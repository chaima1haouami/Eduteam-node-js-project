from pathlib import Path

import numpy as np
import pandas as pd

SEED = 42
N = 1500
OUT = Path(__file__).parent / "data" / "raw" / "projects_raw.csv"
OUT.parent.mkdir(parents=True, exist_ok=True)

rng = np.random.default_rng(SEED)
rows = []

for _ in range(N):
    duree = int(rng.integers(14, 120))              # durée prévue (jours)
    raw = rng.uniform(0, 1.3)                       # > 1 = échéance dépassée
    pct_temps = min(1.0, raw)
    jours_restants = int(round(duree * (1 - raw)))

    nb_membres = int(rng.integers(2, 9))
    nb_taches = int(rng.integers(3, 41))

    vitesse = rng.beta(2, 2) * 1.4                  # rythme de l'équipe
    pct_terminees = float(np.clip(pct_temps * vitesse + rng.normal(0, 0.08), 0, 1))
    nb_terminees = int(round(pct_terminees * nb_taches))
    pct_terminees = nb_terminees / nb_taches

    restantes = nb_taches - nb_terminees
    nb_en_retard = int(rng.binomial(restantes, min(1.0, pct_temps * 0.7))) if restantes else 0

    taches_par_membre = nb_taches / nb_membres
    nb_commentaires = int(rng.poisson(3 + 4 * pct_temps))

    # Règle cachée que le modèle doit apprendre
    ecart = pct_temps - pct_terminees
    score = (
        2.5 * ecart
        + 1.2 * (nb_en_retard / nb_taches)
        + 0.05 * max(0, taches_par_membre - 6)
        + rng.normal(0, 0.12)
    )
    en_retard = int(score > 0.35 or (raw > 1 and restantes > 0))

    rows.append({
        "nb_taches": nb_taches,
        "pct_terminees": round(pct_terminees, 4),
        "nb_en_retard": nb_en_retard,
        "jours_restants": jours_restants,
        "pct_temps_ecoule": round(pct_temps, 4),
        "nb_membres": nb_membres,
        "taches_par_membre": round(taches_par_membre, 4),
        "nb_commentaires": nb_commentaires,
        "en_retard": en_retard,
    })

df = pd.DataFrame(rows)

# Imperfections réalistes : ~2 % de valeurs manquantes et 10 doublons
df["nb_commentaires"] = df["nb_commentaires"].astype(float)
df.loc[rng.random(len(df)) < 0.02, "nb_commentaires"] = np.nan
df = pd.concat([df, df.sample(10, random_state=SEED)], ignore_index=True)

df.to_csv(OUT, index=False)

print(f"Données enregistrées : {OUT}")
print(f"Dimensions : {df.shape}")
print("Valeurs manquantes :", int(df.isna().sum().sum()))
print("Doublons :", int(df.duplicated().sum()))
print("Répartition de la cible :")
print(df["en_retard"].value_counts(normalize=True).round(3))