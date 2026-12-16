from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

ROOT = Path(__file__).parent
RAW_PATH = ROOT / "data" / "raw" / "projects_raw.csv"
REPORTS_DIR = ROOT / "reports"
FIG_DIR = REPORTS_DIR / "figures"
FIG_DIR.mkdir(parents=True, exist_ok=True)

TARGET = "en_retard"
FEATURES = [
    "nb_taches", "pct_terminees", "nb_en_retard", "jours_restants",
    "pct_temps_ecoule", "nb_membres", "taches_par_membre", "nb_commentaires",
]

if not RAW_PATH.exists():
    raise SystemExit("projects_raw.csv introuvable : lance d'abord python generate_data.py")

df = pd.read_csv(RAW_PATH)
out = []


def log(title, obj):
    out.append(f"\n=== {title} ===\n{obj}")


# ---------- 1. Analyse descriptive ----------
log("Dimensions (lignes, colonnes)", df.shape)
log("Types des colonnes", df.dtypes)
log("Aperçu (5 premières lignes)", df.head().to_string())
log("Statistiques descriptives", df.describe().round(3).T)
log("Valeurs manquantes par colonne", df.isna().sum())
log("Nombre de doublons", df.duplicated().sum())
log("Répartition de la cible (%)", (df[TARGET].value_counts(normalize=True) * 100).round(1))

# Moyennes par classe
log("Moyenne des variables selon la cible", df.groupby(TARGET)[FEATURES].mean().round(3).T)

# Corrélations avec la cible
corr = df.corr(numeric_only=True)
log("Corrélation avec la cible", corr[TARGET].drop(TARGET).sort_values().round(3))

# Valeurs aberrantes (méthode IQR)
outliers = {}
for col in FEATURES:
    q1, q3 = df[col].quantile([0.25, 0.75])
    iqr = q3 - q1
    outliers[col] = int(((df[col] < q1 - 1.5 * iqr) | (df[col] > q3 + 1.5 * iqr)).sum())
log("Valeurs aberrantes (règle IQR)", pd.Series(outliers))

# ---------- 2. Visualisations ----------
# a) Répartition de la cible
fig, ax = plt.subplots(figsize=(4.5, 3.8))
counts = df[TARGET].value_counts().sort_index()
ax.bar(["À l'heure", "En retard"], counts.values, color=["#86EFAC", "#F87171"])
for i, v in enumerate(counts.values):
    ax.text(i, v, str(v), ha="center", va="bottom")
ax.set_title("Répartition de la cible")
fig.tight_layout()
fig.savefig(FIG_DIR / "02_cible.png", dpi=150)
plt.close(fig)

# b) Distribution de chaque variable selon la cible
fig, axes = plt.subplots(3, 3, figsize=(13, 10))
for ax, col in zip(axes.flat, FEATURES):
    for val, color, label in [(0, "#5B3FE0", "À l'heure"), (1, "#F87171", "En retard")]:
        ax.hist(df.loc[df[TARGET] == val, col].dropna(), bins=20, alpha=0.6, color=color, label=label)
    ax.set_title(col)
axes.flat[0].legend()
for ax in list(axes.flat)[len(FEATURES):]:
    ax.axis("off")
fig.tight_layout()
fig.savefig(FIG_DIR / "02_distributions.png", dpi=150)
plt.close(fig)

# c) Boîtes à moustaches selon la cible (variables clés)
key = ["pct_terminees", "pct_temps_ecoule", "nb_en_retard", "taches_par_membre"]
fig, axes = plt.subplots(1, 4, figsize=(14, 4))
for ax, col in zip(axes, key):
    data = [df.loc[df[TARGET] == v, col].dropna() for v in (0, 1)]
    ax.boxplot(data, tick_labels=["À l'heure", "En retard"], patch_artist=True)
    ax.set_title(col)
fig.tight_layout()
fig.savefig(FIG_DIR / "02_boxplots.png", dpi=150)
plt.close(fig)

# d) Matrice de corrélation
fig, ax = plt.subplots(figsize=(8.5, 7))
im = ax.imshow(corr, cmap="coolwarm", vmin=-1, vmax=1)
ax.set_xticks(range(len(corr)))
ax.set_xticklabels(corr.columns, rotation=45, ha="right")
ax.set_yticks(range(len(corr)))
ax.set_yticklabels(corr.columns)
for i in range(len(corr)):
    for j in range(len(corr)):
        ax.text(j, i, f"{corr.iloc[i, j]:.2f}", ha="center", va="center", fontsize=7)
fig.colorbar(im)
ax.set_title("Matrice de corrélation")
fig.tight_layout()
fig.savefig(FIG_DIR / "02_correlation.png", dpi=150)
plt.close(fig)

# e) Avancement vs temps écoulé (le signal principal)
fig, ax = plt.subplots(figsize=(6, 5))
ax.scatter(df["pct_temps_ecoule"], df["pct_terminees"], c=df[TARGET],
           cmap="coolwarm", alpha=0.5, s=14)
ax.plot([0, 1], [0, 1], "--", color="gray", label="Avancement = temps écoulé")
ax.set_xlabel("Temps écoulé (part)")
ax.set_ylabel("Tâches terminées (part)")
ax.set_title("Avancement vs temps écoulé (rouge = en retard)")
ax.legend()
fig.tight_layout()
fig.savefig(FIG_DIR / "02_avancement_vs_temps.png", dpi=150)
plt.close(fig)

# ---------- 3. Sauvegarde du rapport ----------
text = "\n".join(str(x) for x in out)
(REPORTS_DIR / "02_data_understanding.txt").write_text(text, encoding="utf-8")
print(text)
print(f"\nFigures enregistrées dans : {FIG_DIR}")