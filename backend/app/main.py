"""SCAN-EO prediction API. The Chrome extension remains fully local and unchanged."""
from __future__ import annotations

import os
from pathlib import Path
from threading import Lock

import joblib
import mlflow
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from prometheus_client import CONTENT_TYPE_LATEST, Counter, generate_latest
from starlette.responses import FileResponse, Response

ROOT = Path(__file__).resolve().parents[2]
MODEL_PATH = Path(os.getenv("SCANEO_MODEL_PATH", ROOT / "backend" / "artifacts" / "model.joblib"))
MODEL_URI = os.getenv("MLFLOW_MODEL_URI")
_model = None
_model_lock = Lock()
PREDICTIONS = Counter("scaneo_predictions_total", "Total prediction requests", ["status"])

app = FastAPI(title="SCAN-EO API", version="1.0.0")


@app.get("/", include_in_schema=False)
def home():
    return FileResponse(ROOT / "backend" / "static" / "index.html")


class PredictionRequest(BaseModel):
    text: str = Field(min_length=1, max_length=100_000)


def get_model():
    global _model
    if _model is None:
        with _model_lock:
            if _model is None:
                if MODEL_URI:
                    _model = mlflow.sklearn.load_model(MODEL_URI)
                elif MODEL_PATH.exists():
                    _model = joblib.load(MODEL_PATH)
                else:
                    raise FileNotFoundError(f"Modèle absent: {MODEL_PATH}")
    return _model


@app.get("/health")
def health():
    return {"status": "ok", "model_ready": MODEL_PATH.exists() or bool(MODEL_URI)}


@app.post("/predict")
def predict(request: PredictionRequest):
    try:
        model = get_model()
    except (FileNotFoundError, OSError) as exc:
        PREDICTIONS.labels(status="error").inc()
        raise HTTPException(status_code=503, detail="Modèle indisponible") from exc
    try:
        bundle = model if isinstance(model, dict) else {"pipeline": model, "labels": []}
        pipeline = bundle["pipeline"]
        prediction = pipeline.predict([request.text])[0]
        probabilities = pipeline.predict_proba([request.text])[0]
        labels = bundle.get("labels") or list(pipeline.classes_)
        scores = {str(label): round(float(score), 6) for label, score in zip(labels, probabilities)}
        PREDICTIONS.labels(status="ok").inc()
        return {"label": str(prediction), "scores": scores}
    except Exception as exc:
        PREDICTIONS.labels(status="error").inc()
        raise HTTPException(status_code=500, detail="Échec de la prédiction") from exc


@app.get("/metrics")
def metrics():
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)
