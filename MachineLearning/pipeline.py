import pandas as pd
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import FunctionTransformer, StandardScaler

FEATURES = [
    "nb_taches", "pct_terminees", "nb_en_retard", "jours_restants",
    "pct_temps_ecoule", "nb_membres", "taches_par_membre", "nb_commentaires",
]


def add_features(X):
    """Variables dérivées calculées à partir des 8 variables brutes."""
    X = pd.DataFrame(X, columns=FEATURES).copy()
    X["ecart_avancement"] = X["pct_temps_ecoule"] - X["pct_terminees"]
    X["ratio_retard"] = X["nb_en_retard"] / X["nb_taches"].clip(lower=1)
    X["charge_restante"] = (1 - X["pct_terminees"]) * X["taches_par_membre"]
    return X


def build_pipeline(clf):
    """Imputation (médiane) -> variables dérivées -> standardisation -> modèle."""
    return Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("fe", FunctionTransformer(add_features)),
        ("scaler", StandardScaler()),
        ("clf", clf),
    ])