"""Parity test: loads ml/artifacts/model.joblib and verifies exact reproduction of
the notebook's CatBoost test-set scores (accuracy 0.3923, macro ROC AUC 0.6605, etc.)."""
import json
from pathlib import Path

import joblib
import pandas as pd
from sklearn.metrics import accuracy_score, balanced_accuracy_score, f1_score, roc_auc_score
from sklearn.model_selection import train_test_split

from ml.pipeline import FEATURES, POSITION_MAP, RANDOM_STATE, PitchIQPipeline, build_features

ROOT = Path(__file__).resolve().parent.parent


def test_model_parity_with_notebook():
    players = pd.read_csv(ROOT / "data" / "players_data_with_all_info.csv")
    teams = pd.read_csv(ROOT / "data" / "teams.csv")
    model = joblib.load(ROOT / "ml" / "artifacts" / "model.joblib")
    le = joblib.load(ROOT / "ml" / "artifacts" / "label_encoder.joblib")
    expected = json.loads((ROOT / "ml" / "artifacts" / "metrics.json").read_text(encoding="utf-8"))["notebook_test"]

    df = build_features(players, teams)
    df["target"] = df["position"].replace(POSITION_MAP)
    X, y = df[FEATURES], le.transform(df["target"])
    _, X_test, _, y_test = train_test_split(X, y, test_size=0.15, stratify=y, random_state=RANDOM_STATE)

    proba = model.predict_proba(X_test)
    pred = proba.argmax(1)
    actual = {
        "accuracy": round(float(accuracy_score(y_test, pred)), 4),
        "balanced_accuracy": round(float(balanced_accuracy_score(y_test, pred)), 4),
        "f1_macro": round(float(f1_score(y_test, pred, average="macro")), 4),
        "roc_auc_macro": round(float(roc_auc_score(y_test, proba, multi_class="ovr", average="macro")), 4),
    }

    assert actual == expected, f"Parity mismatch: actual={actual} vs notebook={expected}"


def test_single_prediction_and_shap():
    pipe = PitchIQPipeline()
    res = pipe.predict_single(
        {
            "dateofbirth": "15-03-2002",
            "updated_at": "2023-06-01T00:00:00Z",
            "gender": "m",
            "image_path": "placeholder",
            "battingstyle": "left-hand-bat",
            "bowlingstyle": "slow-left-arm-orthodox",
            "country_name": "Bangladesh",
            "continent_name": "Asia",
        }
    )
    assert res["predicted_role"] in ["Allrounder", "Batsman", "Bowler", "Wicketkeeper"]
    assert abs(sum(res["probabilities"].values()) - 1.0) < 1e-2
    assert len(res["top_features"]) == 8
    assert all("contribution" in f for f in res["top_features"])
