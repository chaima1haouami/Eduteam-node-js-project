import json
from pathlib import Path

import joblib
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
from sklearn.inspection import permutation_importance
from sklearn.metrics import (
    ConfusionMatrixDisplay,
    RocCurveDisplay,
    accuracy_score,
    classification_report,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)

from pipeline import FEATURES

ROOT = Path(__file__).parent
TEST_PATH = ROOT / "data" / "processed" / "test.csv"
MODEL_PATH = ROOT / "models" / "best_model.joblib"
REPORTS_DIR = ROOT / "reports"
FIG_DIR = REPORTS_DIR / "figures"
FIG_DIR.mkdir(parents=True, exist_ok=True)

SEED = 42
TARGET = "en_retard"

if not TEST_PATH.exists() or not MODEL_PATH.exists():
    raise SystemExit("test.csv ou best_model.joblib introuvable : lance data_preparation.py puis modeling.py")

# Le jeu de test n'a jamais servi à choisir ni à régler le modèle
test = pd.read_csv(TEST_PATH)
X_test, y_test = test[FEATURES], test[TARGET]
model = joblib.load(MODEL_PATH)

y_pred = model.predict(X_test)
y_proba = model.predict_proba(X_test)[:, 1]

# 1. Métriques globales
metrics = {
    "accuracy": accuracy_score(y_test, y_pred),
    "precision": precision_score(y_test, y_pred),
    "recall": recall_score(y_test, y_pred),
    "f1": f1_score(y_test, y_pred),
    "roc_auc": roc_auc_score(y_test, y_proba),
}
metrics = {k: round(float(v), 3) for k, v in metrics.items()}
print("Métriques sur le jeu de test :")
for k, v in metrics.items():
    print(f"  {k:10s} {v:.3f}")
print("\n", classification_report(y_test, y_pred, digits=3))

# 2. Matrice de confusion et courbe ROC
fig, axes = plt.subplots(1, 2, figsize=(11, 4.5))
ConfusionMatrixDisplay.from_predictions(y_test, y_pred, ax=axes[0], colorbar=False)
axes[0].set_title("Matrice de confusion (test)")
RocCurveDisplay.from_predictions(y_test, y_proba, ax=axes[1])
axes[1].plot([0, 1], [0, 1], "k--", alpha=0.4)
axes[1].set_title(f"Courbe ROC (AUC = {metrics['roc_auc']:.3f})")
fig.tight_layout()
fig.savefig(FIG_DIR / "05_confusion_roc.png", dpi=150)
plt.close(fig)

# 3. Importance des variables par permutation (détection de fuite de cible)
perm = permutation_importance(
    model, X_test, y_test, scoring="f1", n_repeats=20, random_state=SEED, n_jobs=-1
)
importance = (
    pd.DataFrame({"feature": FEATURES, "importance": perm.importances_mean, "std": perm.importances_std})
    .sort_values("importance", ascending=False)
)
print("Importance par permutation (baisse de F1) :")
print(importance.round(3).to_string(index=False))
importance.to_csv(REPORTS_DIR / "05_permutation_importance.csv", index=False)

fig, ax = plt.subplots(figsize=(7, 4.5))
imp = importance.iloc[::-1]
ax.barh(imp["feature"], imp["importance"], xerr=imp["std"])
ax.set_xlabel("Baisse de F1 après permutation")
ax.set_title("Importance des variables (test)")
fig.tight_layout()
fig.savefig(FIG_DIR / "05_permutation_importance.png", dpi=150)
plt.close(fig)

# 4. Effet du seuil de décision (utile si on veut privilégier le rappel)
rows = []
for t in [0.2, 0.3, 0.4, 0.5, 0.6, 0.7]:
    pred_t = (y_proba >= t).astype(int)
    rows.append({
        "seuil": t,
        "precision": round(precision_score(y_test, pred_t, zero_division=0), 3),
        "recall": round(recall_score(y_test, pred_t), 3),
        "f1": round(f1_score(y_test, pred_t), 3),
    })
thresholds = pd.DataFrame(rows)
print("\nEffet du seuil :")
print(thresholds.to_string(index=False))
thresholds.to_csv(REPORTS_DIR / "05_threshold_analysis.csv", index=False)

# 5. Sauvegarde des métriques
(REPORTS_DIR / "05_test_metrics.json").write_text(
    json.dumps(metrics, indent=2, ensure_ascii=False), encoding="utf-8"
)
print(f"\nRapports enregistrés dans {REPORTS_DIR}")