from pathlib import Path

import pandas as pd
from sklearn.model_selection import train_test_split

ROOT = Path(__file__).parent
RAW_PATH = ROOT / "data" / "raw" / "projects_raw.csv"
PROCESSED = ROOT / "data" / "processed"
PROCESSED.mkdir(parents=True, exist_ok=True)

SEED = 42
TARGET = "en_retard"

if not RAW_PATH.exists():
    raise SystemExit("projects_raw.csv introuvable : lance d'abord python generate_data.py")

df = pd.read_csv(RAW_PATH)
print(f"Lignes brutes : {len(df)}")

# 1. Doublons
n = len(df)
df = df.drop_duplicates()
print(f"Doublons supprimés : {n - len(df)}")

# 2. Valeurs incohérentes
n = len(df)
valid = (
    (df["nb_taches"] >= 1)
    & (df["nb_membres"] >= 1)
    & df["pct_terminees"].between(0, 1)
    & df["pct_temps_ecoule"].between(0, 1)
    & (df["nb_en_retard"] >= 0)
    & (df["nb_en_retard"] <= df["nb_taches"])
)
df = df[valid]
print(f"Lignes incohérentes supprimées : {n - len(df)}")

# 3. Séparation train / test (stratifiée), AVANT toute imputation
train, test = train_test_split(df, test_size=0.2, stratify=df[TARGET], random_state=SEED)
train.to_csv(PROCESSED / "train.csv", index=False)
test.to_csv(PROCESSED / "test.csv", index=False)

print(f"\nTrain : {len(train)} lignes | Test : {len(test)} lignes")
print("Part de retards (train / test) :",
      round(train[TARGET].mean(), 3), "/", round(test[TARGET].mean(), 3))
missing = train.isna().sum()
print("Valeurs manquantes restantes (train) :")
print(missing[missing > 0])
print("\nLes valeurs manquantes seront imputées (médiane) dans le pipeline de "
      "modélisation, calculée sur le train uniquement, pour éviter toute fuite de données.")