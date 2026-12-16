import json
from pathlib import Path

import joblib
import pandas as pd
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GridSearchCV, StratifiedKFold, cross_validate

from pipeline import FEATURES, build_pipeline

ROOT = Path(__file__).parent
TRAIN_PATH = ROOT / "data" / "processed" / "train.csv"
MODELS_DIR = ROOT / "models"
REPORTS_DIR = ROOT / "reports"
MODELS_DIR.mkdir(exist_ok=True)
REPORTS_DIR.mkdir(exist_ok=True)

SEED = 42
TARGET = "en_retard"

if not TRAIN_PATH.exists():
    raise SystemExit("train.csv introuvable : lance d'abord python 03_data_preparation.py")

train = pd.read_csv(TRAIN_PATH)
X, y = train[FEATURES], train[TARGET]
cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)

candidates = {
    "Régression logistique": LogisticRegression(max_iter=1000, class_weight="balanced"),
    "Random Forest": RandomForestClassifier(n_estimators=200, class_weight="balanced", random_state=SEED),
    "Gradient Boosting": GradientBoostingClassifier(random_state=SEED),
}
scoring = ["accuracy", "precision", "recall", "f1", "roc_auc"]

# 1. Comparaison par validation croisée (sur le train uniquement)
rows = []
for name, clf in candidates.items():
    res = cross_validate(build_pipeline(clf), X, y, cv=cv, scoring=scoring)
    row = {"modèle": name}
    for m in scoring:
        row[m] = round(res[f"test_{m}"].mean(), 3)
        row[f"{m}_std"] = round(res[f"test_{m}"].std(), 3)
    rows.append(row)
    print(f"{name:25s} F1={row['f1']:.3f}  rappel={row['recall']:.3f}  AUC={row['roc_auc']:.3f}")

comparison = pd.DataFrame(rows).sort_values("f1", ascending=False)
comparison.to_csv(REPORTS_DIR / "04_model_comparison.csv", index=False)
best_name = comparison.iloc[0]["modèle"]
print(f"\nMeilleur modèle (F1 moyen) : {best_name}")

# 2. Réglage des hyperparamètres du meilleur modèle
grids = {
    "Régression logistique": {"clf__C": [0.1, 1, 10]},
    "Random Forest": {"clf__n_estimators": [200, 400], "clf__max_depth": [6, 10, None],
                      "clf__min_samples_leaf": [1, 3, 5]},
    "Gradient Boosting": {"clf__n_estimators": [100, 200], "clf__learning_rate": [0.05, 0.1],
                          "clf__max_depth": [2, 3]},
}
search = GridSearchCV(build_pipeline(candidates[best_name]), grids[best_name],
                      scoring="f1", cv=cv, refit=True)
search.fit(X, y)

print("Meilleurs hyperparamètres :", search.best_params_)
print(f"F1 en validation croisée : {search.best_score_:.3f}")

joblib.dump(search.best_estimator_, MODELS_DIR / "best_model.joblib")
(REPORTS_DIR / "04_best_params.json").write_text(
    json.dumps({"modèle": best_name, "params": search.best_params_,
                "f1_cv": round(search.best_score_, 3)}, indent=2, ensure_ascii=False),
    encoding="utf-8",
)