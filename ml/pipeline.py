"""PitchIQ ML pipeline: exact notebook feature engineering, CatBoost inference,
TreeSHAP explanations, and preprocessed-space similarity / KMeans clustering.

IMPORTANT:
- `build_features()` and `make_model()` match `notebook/CSE422_Cricket_Position_Prediction.ipynb`
  sections 3-7 verbatim so parity tests reproduce the exact test metrics.
- No match statistics exist in the dataset; features are strictly player profile attributes.
"""
from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd
from catboost import CatBoostClassifier, Pool
from imblearn.over_sampling import SMOTE
from imblearn.pipeline import Pipeline as ImbPipeline
from sklearn.cluster import KMeans
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.neighbors import NearestNeighbors
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

RANDOM_STATE = 42
POSITION_MAP = {
    "Middle Order Batter": "Batsman",
    "Top Order Batter": "Batsman",
    "Batting Allrounder": "Allrounder",
    "Bowling Allrounder": "Allrounder",
}
NUM_FEATURES = ["age", "country_size", "updated_year"]
BIN_FEATURES = [
    "female",
    "dob_placeholder",
    "has_photo",
    "bat_missing",
    "bowl_missing",
    "left_hand_bat",
    "bowl_arm_left",
    "bowl_pace",
    "bowl_spin",
    "bowl_wrist_spin",
    "bat_bowl_same_side",
    "national_team",
    "country_in_teams",
]
CAT_FEATURES = ["battingstyle", "bowlingstyle", "continent_name", "country_name"]
FEATURES = NUM_FEATURES + BIN_FEATURES + CAT_FEATURES

FEATURE_LABELS: Dict[str, str] = {
    "age": "Player Age",
    "country_size": "Country Pool Size",
    "updated_year": "Record Year",
    "female": "Gender (Female)",
    "dob_placeholder": "Placeholder DOB",
    "has_photo": "Has Profile Photo",
    "bat_missing": "Missing Batting Style",
    "bowl_missing": "Missing Bowling Style",
    "left_hand_bat": "Left-Handed Batter",
    "bowl_arm_left": "Left-Arm Bowler",
    "bowl_pace": "Pace Bowler",
    "bowl_spin": "Spin Bowler",
    "bowl_wrist_spin": "Wrist Spinner",
    "bat_bowl_same_side": "Same-Side Bat & Bowl",
    "national_team": "National Team Country",
    "country_in_teams": "Country in Teams List",
    "battingstyle": "Batting Style",
    "bowlingstyle": "Bowling Style",
    "continent_name": "Continent",
    "country_name": "Country",
}

CLUSTER_LABELS: Dict[int, str] = {
    0: "Established Cricket Nations Profile",
    1: "Emerging & Associate Profile",
    2: "Specialist Spin / All-Phase Profile",
}


def build_features(
    players: pd.DataFrame,
    teams: pd.DataFrame,
    country_size: Optional[Dict[str, int]] = None,
) -> pd.DataFrame:
    """Raw player rows (CSV schema) -> the 20 model features. Same code as notebook section 3.
    country_size: dict from training; pass it at prediction time so one new row isn't size 1."""
    df = players.copy()
    # Style columns can arrive as all-NaN float columns (e.g. a CSV with an empty column);
    # cast to object so the string fills below work on every pandas version.
    for col in ("battingstyle", "bowlingstyle"):
        df[col] = df[col].astype("object")
    dob = pd.to_datetime(df["dateofbirth"], format="%d-%m-%Y", errors="coerce")
    updated = pd.to_datetime(df["updated_at"]).dt.tz_localize(None)
    placeholder_dob = dob.isna() | ((dob.dt.day == 1) & (dob.dt.month == 1))
    df["dob_placeholder"] = placeholder_dob.astype(int)
    age = (updated - dob).dt.days / 365.25
    age[placeholder_dob | (age < 10) | (age > 80)] = np.nan
    df["age"] = age
    df["has_photo"] = (~df["image_path"].fillna("placeholder").str.contains("placeholder")).astype(int)
    df["female"] = (df["gender"] == "f").astype(int)
    df["bat_missing"] = df["battingstyle"].isna().astype(int)
    df["bowl_missing"] = df["bowlingstyle"].isna().astype(int)
    df["left_hand_bat"] = (df["battingstyle"] == "left-hand-bat").astype(int)
    bs = df["bowlingstyle"].fillna("")
    df["bowl_arm_left"] = bs.str.contains("left").astype(int)
    df["bowl_pace"] = bs.str.contains("fast").astype(int)
    df["bowl_spin"] = ((bs != "") & ~bs.str.contains("fast")).astype(int)
    df["bowl_wrist_spin"] = bs.isin(["legbreak", "legbreak-googly", "left-arm-chinaman"]).astype(int)
    df["bat_bowl_same_side"] = (
        ((df["battingstyle"] == "right-hand-bat") & bs.str.startswith("right"))
        | (
            (df["battingstyle"] == "left-hand-bat")
            & (bs.str.startswith("left") | bs.str.startswith("slow-left"))
        )
    ).astype(int)
    df["updated_year"] = updated.dt.year
    national = set(teams.loc[teams["national_team"] == True, "name"])  # noqa: E712
    listed = set(teams["name"])
    df["national_team"] = df["country_name"].isin(national).astype(int)
    df["country_in_teams"] = df["country_name"].isin(listed).astype(int)
    sizes = country_size if country_size is not None else df["country_name"].value_counts().to_dict()
    df["country_size"] = df["country_name"].map(sizes).fillna(1)
    df["battingstyle"] = df["battingstyle"].fillna("Unknown")
    df["bowlingstyle"] = df["bowlingstyle"].fillna("Unknown")
    return df


def _describe_clusters(features: pd.DataFrame, assignments: np.ndarray) -> Dict[int, str]:
    """Name each KMeans cluster from what its members actually share, instead of a fixed
    map that may not match the fitted clusters. `features` = output of build_model_features."""
    feats = features.reset_index(drop=True)
    overall_age = float(feats["age"].mean())
    labels: Dict[int, str] = {}
    for cid in sorted(set(int(c) for c in assignments)):
        g = feats[assignments == cid]
        missing = float(((g["bowl_missing"] == 1) & (g["bat_missing"] == 1)).mean())
        age = g["age"].mean()
        if missing >= 0.6:
            name = "Sparse Profiles (styles not recorded)"
        else:
            age_txt = f"avg age {age:.0f}" if pd.notna(age) else "age unknown"
            if pd.notna(age) and age >= overall_age + 8:
                name = f"Veteran Profiles ({age_txt})"
            else:
                name = f"Active-Age Profiles ({age_txt})"
            pace, spin = float(g["bowl_pace"].mean()), float(g["bowl_spin"].mean())
            if pace >= 0.6:
                name = name.replace("Profiles", "Pace-Leaning Profiles")
            elif spin >= 0.6:
                name = name.replace("Profiles", "Spin-Leaning Profiles")
        labels[cid] = name
    return labels


def make_model() -> ImbPipeline:
    """Create the exact preprocessing + SMOTE + CatBoost pipeline from the notebook."""
    preprocess = ColumnTransformer(
        [
            (
                "num",
                Pipeline([("impute", SimpleImputer(strategy="median")), ("scale", StandardScaler())]),
                NUM_FEATURES,
            ),
            ("bin", "passthrough", BIN_FEATURES),
            (
                "cat",
                OneHotEncoder(handle_unknown="infrequent_if_exist", min_frequency=50, sparse_output=False),
                CAT_FEATURES,
            ),
        ]
    )
    return ImbPipeline(
        [
            ("prep", preprocess),
            ("smote", SMOTE(random_state=RANDOM_STATE)),
            (
                "model",
                CatBoostClassifier(
                    iterations=300,
                    learning_rate=0.05,
                    depth=6,
                    thread_count=-1,
                    random_seed=RANDOM_STATE,
                    verbose=0,
                    allow_writing_files=False,
                ),
            ),
        ]
    )


def _map_encoded_col_to_feature(col_name: str) -> str:
    """Map a ColumnTransformer output feature name back to one of the 20 raw FEATURES."""
    if col_name.startswith("num__"):
        return col_name[len("num__") :]
    if col_name.startswith("bin__"):
        return col_name[len("bin__") :]
    if col_name.startswith("cat__"):
        rest = col_name[len("cat__") :]
        for cat_feat in CAT_FEATURES:
            if rest.startswith(cat_feat + "_"):
                return cat_feat
    return col_name


class PitchIQPipeline:
    """Runtime wrapper around the trained CatBoost pipeline for single/batch inference,
    SHAP explanations, and nearest-neighbour / KMeans clustering."""

    def __init__(
        self,
        artifacts_dir: Optional[Path] = None,
        data_dir: Optional[Path] = None,
    ) -> None:
        root = Path(__file__).resolve().parent.parent
        self.artifacts_dir = Path(artifacts_dir) if artifacts_dir else root / "ml" / "artifacts"
        self.data_dir = Path(data_dir) if data_dir else root / "data"

        self.model: ImbPipeline = joblib.load(self.artifacts_dir / "model.joblib")
        self.label_encoder = joblib.load(self.artifacts_dir / "label_encoder.joblib")
        with open(self.artifacts_dir / "feature_config.json", "r", encoding="utf-8") as f:
            self.config: Dict[str, Any] = json.load(f)
        metrics_path = self.artifacts_dir / "metrics.json"
        self.metrics: Dict[str, Any] = (
            json.load(open(metrics_path, "r", encoding="utf-8")) if metrics_path.exists() else {}
        )
        self.teams_df: pd.DataFrame = pd.read_csv(self.data_dir / "teams.csv")
        self.classes: List[str] = list(self.label_encoder.classes_)
        self.prep: ColumnTransformer = self.model.named_steps["prep"]
        self.catboost: CatBoostClassifier = self.model.named_steps["model"]

        # Map transformed columns back to the 20 base features for SHAP aggregation
        self.transformed_names: List[str] = list(self.prep.get_feature_names_out())
        self.base_feature_for_col: List[str] = [
            _map_encoded_col_to_feature(c) for c in self.transformed_names
        ]

        # Lazy-loaded nearest-neighbour index & KMeans clusterer
        self._nn: Optional[NearestNeighbors] = None
        self._kmeans: Optional[KMeans] = None
        self._player_ids: Optional[np.ndarray] = None
        self._X_index: Optional[np.ndarray] = None
        self._cluster_assignments: Optional[np.ndarray] = None
        self._id_to_pos: Dict[int, int] = {}
        self.cluster_labels: Dict[int, str] = dict(CLUSTER_LABELS)

    def raw_dict_to_df(self, profile: Dict[str, Any]) -> pd.DataFrame:
        """Convert a user-supplied profile dict into a 1-row DataFrame matching CSV schema."""
        updated_at = profile.get("updated_at") or "2023-06-01T00:00:00Z"
        dob = profile.get("dateofbirth")
        age = profile.get("age")
        if not dob and age is not None:
            # Synthesize a non-Jan-1 DOB relative to updated_at so build_features computes exact age
            try:
                ref = pd.to_datetime(updated_at).tz_localize(None)
            except Exception:
                ref = datetime(2023, 6, 1, tzinfo=timezone.utc).replace(tzinfo=None)
            dob_dt = ref - pd.Timedelta(days=float(age) * 365.25)
            # Avoid Jan 1 placeholder trigger
            if dob_dt.day == 1 and dob_dt.month == 1:
                dob_dt = dob_dt + pd.Timedelta(days=1)
            dob = dob_dt.strftime("%d-%m-%Y")

        battingstyle = profile.get("battingstyle") or np.nan
        bowlingstyle = profile.get("bowlingstyle") or np.nan
        if isinstance(battingstyle, str) and battingstyle.strip().lower() in ("", "none", "unknown"):
            battingstyle = np.nan
        if isinstance(bowlingstyle, str) and bowlingstyle.strip().lower() in ("", "none", "unknown"):
            bowlingstyle = np.nan

        row = {
            "dateofbirth": dob if dob else np.nan,
            "updated_at": updated_at,
            "gender": (profile.get("gender") or "m").lower(),
            "image_path": profile.get("image_path") or "placeholder",
            "battingstyle": battingstyle,
            "bowlingstyle": bowlingstyle,
            "country_name": profile.get("country_name") or "Unknown",
            "continent_name": profile.get("continent_name") or "Unknown",
        }
        return pd.DataFrame([row])

    def build_model_features(self, df: pd.DataFrame) -> pd.DataFrame:
        """Build the exact 20 features using training-time country_size."""
        featured = build_features(df, self.teams_df, country_size=self.config["country_size"])
        return featured[FEATURES]

    def predict_single(self, profile: Dict[str, Any], top_k_features: int = 8) -> Dict[str, Any]:
        """Predict role, probabilities, confidence, and TreeSHAP feature contributions."""
        raw_df = self.raw_dict_to_df(profile)
        X = self.build_model_features(raw_df)
        proba = self.model.predict_proba(X)[0]
        pred_idx = int(np.argmax(proba))
        pred_role = self.classes[pred_idx]
        confidence = float(proba[pred_idx])
        probs = {cls: round(float(p), 4) for cls, p in zip(self.classes, proba)}

        explanations = self._explain_row(X, pred_idx, top_k=top_k_features)

        return {
            "predicted_role": pred_role,
            "confidence": round(confidence, 4),
            "probabilities": probs,
            "top_features": explanations,
            "model_info": {
                "name": "CatBoost (depth 6, SMOTE)",
                "test_accuracy": self.metrics.get("this_run_test", {}).get("accuracy", 0.3923),
                "test_roc_auc_macro": self.metrics.get("this_run_test", {}).get("roc_auc_macro", 0.6605),
                "baseline_accuracy": 0.3286,
            },
        }

    def predict_dataframe(self, df: pd.DataFrame) -> List[Dict[str, Any]]:
        """Batch-predict roles and probabilities for a DataFrame in CSV schema."""
        X = self.build_model_features(df)
        probas = self.model.predict_proba(X)
        results: List[Dict[str, Any]] = []
        for idx in range(len(X)):
            p = probas[idx]
            pred_idx = int(np.argmax(p))
            results.append(
                {
                    "predicted_role": self.classes[pred_idx],
                    "confidence": round(float(p[pred_idx]), 4),
                    "probabilities": {cls: round(float(val), 4) for cls, val in zip(self.classes, p)},
                }
            )
        return results

    def _explain_row(self, X: pd.DataFrame, pred_idx: int, top_k: int = 8) -> List[Dict[str, Any]]:
        """Compute per-class CatBoost TreeSHAP values aggregated to the 20 raw features."""
        X_prep = self.prep.transform(X)
        try:
            shap_vals = self.catboost.get_feature_importance(Pool(X_prep), type="ShapValues")
            # For multiclass CatBoost: shape is (n_samples, n_classes, n_features + 1)
            if shap_vals.ndim == 3:
                row_shap = shap_vals[0, pred_idx, :-1]
            else:
                row_shap = shap_vals[0, :-1]
        except Exception:
            # Fallback to global feature importances if SHAP fails
            row_shap = self.catboost.get_feature_importance()

        agg: Dict[str, float] = {f: 0.0 for f in FEATURES}
        for val, base_feat in zip(row_shap, self.base_feature_for_col):
            if base_feat in agg:
                agg[base_feat] += float(val)

        row_values = X.iloc[0].to_dict()
        items = []
        for feat, contribution in agg.items():
            raw_val = row_values.get(feat)
            if isinstance(raw_val, (float, np.floating)) and np.isnan(raw_val):
                display_val: Any = None
            elif isinstance(raw_val, (np.integer, np.floating)):
                display_val = round(float(raw_val), 2)
            else:
                display_val = raw_val
            items.append(
                {
                    "feature": feat,
                    "label": FEATURE_LABELS.get(feat, feat),
                    "value": display_val,
                    "contribution": round(contribution, 4),
                    "direction": "positive" if contribution >= 0 else "negative",
                }
            )
        items.sort(key=lambda x: abs(x["contribution"]), reverse=True)
        return items[:top_k]

    def fit_similarity_index(self, players_df: pd.DataFrame, n_clusters: int = 3) -> None:
        """Fit NearestNeighbors and KMeans (k=3, matching notebook) in preprocessed feature space."""
        X = self.build_model_features(players_df)
        X_prep = self._similarity_space(self.prep.transform(X).astype(np.float32))
        self._player_ids = players_df["id"].to_numpy(dtype=np.int64)
        self._X_index = X_prep
        self._id_to_pos = {int(pid): i for i, pid in enumerate(self._player_ids)}

        self._nn = NearestNeighbors(n_neighbors=25, metric="euclidean", algorithm="auto")
        self._nn.fit(X_prep)

        self._kmeans = KMeans(n_clusters=n_clusters, random_state=RANDOM_STATE, n_init=10)
        self._cluster_assignments = self._kmeans.fit_predict(X_prep)
        self.cluster_labels = _describe_clusters(X, self._cluster_assignments)

    # Columns that describe how a record was collected, not how a player plays.
    # They separate Sportmonks from Cricinfo rows almost perfectly, so leaving them in
    # makes clusters and "similar players" follow the data source instead of the profile.
    SIMILARITY_EXCLUDED = ("updated_year", "has_photo")

    def _similarity_space(self, X_prep: np.ndarray) -> np.ndarray:
        X_sim = np.array(X_prep, dtype=np.float32, copy=True)
        for i, feat in enumerate(self.base_feature_for_col):
            if feat in self.SIMILARITY_EXCLUDED:
                X_sim[:, i] = 0.0
        return X_sim

    def cluster_label(self, cluster_id: Optional[int]) -> str:
        if cluster_id is None:
            return "Unclustered"
        return self.cluster_labels.get(int(cluster_id), f"Cluster {cluster_id}")

    def get_similar_by_id(self, player_id: int, k: int = 5) -> Tuple[List[Tuple[int, float]], int]:
        """Return [(neighbor_player_id, similarity_score), ...] and the player's KMeans cluster."""
        if self._nn is None or self._X_index is None or self._player_ids is None:
            raise RuntimeError("Similarity index is not initialized.")
        if player_id not in self._id_to_pos:
            raise KeyError(f"Player {player_id} not found in similarity index.")
        pos = self._id_to_pos[player_id]
        vec = self._X_index[pos : pos + 1]
        n_query = min(k + 1, len(self._player_ids))
        dists, indices = self._nn.kneighbors(vec, n_neighbors=n_query)
        neighbors: List[Tuple[int, float]] = []
        for dist, idx in zip(dists[0], indices[0]):
            nid = int(self._player_ids[idx])
            if nid == player_id:
                continue
            sim = round(float(1.0 / (1.0 + dist)), 4)
            neighbors.append((nid, sim))
            if len(neighbors) >= k:
                break
        cluster = int(self._cluster_assignments[pos]) if self._cluster_assignments is not None else 0
        return neighbors, cluster

    def get_similar_by_profile(self, profile: Dict[str, Any], k: int = 5) -> Tuple[List[Tuple[int, float]], int]:
        """Find top-k pro players in the dataset most similar to an arbitrary input profile."""
        if self._nn is None or self._X_index is None or self._player_ids is None:
            raise RuntimeError("Similarity index is not initialized.")
        raw_df = self.raw_dict_to_df(profile)
        X = self.build_model_features(raw_df)
        vec = self._similarity_space(self.prep.transform(X).astype(np.float32))
        n_query = min(k, len(self._player_ids))
        dists, indices = self._nn.kneighbors(vec, n_neighbors=n_query)
        neighbors = [
            (int(self._player_ids[idx]), round(float(1.0 / (1.0 + dist)), 4))
            for dist, idx in zip(dists[0], indices[0])
        ]
        cluster = int(self._kmeans.predict(vec)[0]) if self._kmeans is not None else 0
        return neighbors, cluster
