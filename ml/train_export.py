"""Re-train the notebook's best model (CatBoost, depth 6, SMOTE) and save it for the app.

This copies the notebook's preprocessing exactly (CSE422_Cricket_Position_Prediction.ipynb,
sections 3-7), uses the same 70/15/15 stratified split with random_state=42, and checks the
test-set scores against figures/results.json (parity check).

Saves to ml/artifacts/:
  model.joblib           full pipeline: ColumnTransformer (median imputer + StandardScaler +
                         OneHotEncoder) -> SMOTE -> CatBoostClassifier. Call .predict_proba(X).
  label_encoder.joblib   class index <-> name (Allrounder, Batsman, Bowler, Wicketkeeper)
  feature_config.json    feature lists, country sizes, team sets: everything build_features() needs
  metrics.json           test-set scores of this run next to the notebook's scores

Usage:  python ml/train_export.py --players data/players_data_with_all_info.csv --teams data/teams.csv
"""
import argparse
import json
import os
import sys
from pathlib import Path

import joblib
import pandas as pd
from sklearn.metrics import accuracy_score, balanced_accuracy_score, f1_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder

# Allow running directly as `python ml/train_export.py` or importing as `ml.train_export`
_ROOT = str(Path(__file__).resolve().parent.parent)
if _ROOT not in sys.path:
    sys.path.insert(0, _ROOT)

from ml.pipeline import (  # noqa: E402
    BIN_FEATURES,
    CAT_FEATURES,
    FEATURES,
    NUM_FEATURES,
    POSITION_MAP,
    RANDOM_STATE,
    build_features,
    make_model,
)


def main(a):
    players, teams = pd.read_csv(a.players), pd.read_csv(a.teams)
    df = build_features(players, teams)
    df["target"] = df["position"].replace(POSITION_MAP)
    classes = sorted(df["target"].unique())
    le = LabelEncoder().fit(classes)
    X, y = df[FEATURES], le.transform(df["target"])
    X_temp, X_test, y_temp, y_test = train_test_split(X, y, test_size=0.15, stratify=y, random_state=RANDOM_STATE)
    X_train, X_val, y_train, y_val = train_test_split(
        X_temp, y_temp, test_size=0.15 / 0.85, stratify=y_temp, random_state=RANDOM_STATE
    )
    model = make_model().fit(X_train, y_train)
    proba = model.predict_proba(X_test)
    pred = proba.argmax(1)
    mine = {
        "accuracy": accuracy_score(y_test, pred),
        "balanced_accuracy": balanced_accuracy_score(y_test, pred),
        "f1_macro": f1_score(y_test, pred, average="macro"),
        "roc_auc_macro": roc_auc_score(y_test, proba, multi_class="ovr", average="macro"),
    }
    mine = {k: round(float(v), 4) for k, v in mine.items()}
    notebook = {}
    if a.results and os.path.exists(a.results):
        import ast

        with open(a.results, "r", encoding="utf-8") as f:
            r = json.load(f)["results"]
        r = ast.literal_eval(r) if isinstance(r, str) else r
        notebook = {k: r["CatBoost"][k] for k in mine}
    print("this run :", mine)
    print("notebook :", notebook)

    os.makedirs(a.out, exist_ok=True)
    joblib.dump(model, f"{a.out}/model.joblib")
    joblib.dump(le, f"{a.out}/label_encoder.joblib")
    with open(f"{a.out}/feature_config.json", "w", encoding="utf-8") as f:
        json.dump(
            {
                "model": "CatBoost (depth 6, 300 iterations, lr 0.05) with SMOTE, selected on validation macro ROC AUC",
                "classes": list(le.classes_),
                "num_features": NUM_FEATURES,
                "bin_features": BIN_FEATURES,
                "cat_features": CAT_FEATURES,
                "country_size": df["country_name"].value_counts().to_dict(),
                "national_teams": sorted(teams.loc[teams["national_team"] == True, "name"]),  # noqa: E712
                "listed_teams": sorted(teams["name"]),
                "train_rows": len(X_train),
                "trained_on": os.path.basename(a.players),
            },
            f,
            indent=2,
        )
    with open(f"{a.out}/metrics.json", "w", encoding="utf-8") as f:
        json.dump({"this_run_test": mine, "notebook_test": notebook}, f, indent=2)
    print("saved to", a.out)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--players", default="data/players_data_with_all_info.csv")
    p.add_argument("--teams", default="data/teams.csv")
    p.add_argument("--results", default="notebook/figures/results.json")
    p.add_argument("--out", default="ml/artifacts")
    main(p.parse_args())
