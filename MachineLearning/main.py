import os
from pathlib import Path

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import Field, create_model

from pipeline import FEATURES  # nécessaire aussi pour le chargement de joblib (add_features)

ROOT = Path(__file__).parent
MODEL_PATH = ROOT / "models" / "best_model.joblib"

# Seuil de décision : plus il est bas, plus on détecte de projets à risque (rappel élevé)
THRESHOLD = float(os.getenv("DELAY_THRESHOLD", "0.5"))

if not MODEL_PATH.exists():
    raise RuntimeError("best_model.joblib introuvable : lance d'abord python modeling.py")

model = joblib.load(MODEL_PATH)

# Schéma d'entrée construit à partir de FEATURES.
# Les variables pct_* sont des fractions entre 0 et 1 ; les autres sont >= 0.
fields = {}
for name in FEATURES:
    if name.startswith("pct_"):
        fields[name] = (float, Field(..., ge=0, le=1))
    else:
        fields[name] = (float, Field(..., ge=0))

ProjectFeatures = create_model("ProjectFeatures", **fields)

app = FastAPI(title="Eduteam - Prédiction de retard de projet")


@app.get("/health")
def health():
    return {"status": "ok", "threshold": THRESHOLD, "features": FEATURES}


@app.post("/predict")
def predict(payload: ProjectFeatures):
    try:
        X = pd.DataFrame([payload.model_dump()])[FEATURES]
        proba = float(model.predict_proba(X)[0, 1])
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Erreur de prédiction : {exc}")

    return {
        "en_retard": proba >= THRESHOLD,
        "probabilite_retard": round(proba, 3),
        "seuil": THRESHOLD,
    }