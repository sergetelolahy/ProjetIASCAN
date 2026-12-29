"""Train a backend model from the repository's labeled CSV dataset."""
from __future__ import annotations

import argparse
from pathlib import Path

import joblib
import mlflow
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline


def train(data_path: Path, output_path: Path) -> dict[str, float]:
    frame = pd.read_csv(data_path, encoding="utf-8-sig")
    if not {"texte", "label"}.issubset(frame.columns):
        raise ValueError("Le CSV doit contenir les colonnes 'texte' et 'label'.")
    frame = frame.dropna(subset=["texte", "label"])
    frame["texte"] = frame["texte"].astype(str)
    if frame["label"].nunique() < 2:
        raise ValueError("Il faut au moins deux classes dans la colonne label.")

    x_train, x_test, y_train, y_test = train_test_split(
        frame["texte"], frame["label"], test_size=0.2, random_state=42,
        stratify=frame["label"],
    )
    pipeline = Pipeline([
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2), max_features=50000,
                                  strip_accents="unicode")),
        ("classifier", LogisticRegression(max_iter=1000, class_weight="balanced")),
    ])
    pipeline.fit(x_train, y_train)
    predicted = pipeline.predict(x_test)
    metrics = {
        "accuracy": float(accuracy_score(y_test, predicted)),
        "f1_macro": float(f1_score(y_test, predicted, average="macro")),
        "train_rows": float(len(x_train)),
        "test_rows": float(len(x_test)),
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump({"pipeline": pipeline, "labels": list(pipeline.classes_)}, output_path)
    mlflow.set_experiment("scan-eo")
    with mlflow.start_run():
        mlflow.log_params({"model": "tfidf_logistic_regression", "ngram_range": "1,2"})
        mlflow.log_metrics(metrics)
        mlflow.log_artifact(str(output_path))
        mlflow.sklearn.log_model(pipeline, artifact_path="model")
    return metrics


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, default=Path("dataset_complet.csv"))
    parser.add_argument("--output", type=Path, default=Path("backend/artifacts/model.joblib"))
    args = parser.parse_args()
    print(train(args.data, args.output))
