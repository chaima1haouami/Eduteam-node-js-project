import { useEffect, useState } from "react";

// À ADAPTER : URL de ton backend (ou utilise un proxy)
const API_URL = import.meta.env?.VITE_API_URL || "http://localhost:5000";

function niveau(proba) {
  if (proba >= 0.6) return { label: "Risque élevé", color: "#dc2626" };
  if (proba >= 0.3) return { label: "Risque modéré", color: "#d97706" };
  return { label: "Risque faible", color: "#16a34a" };
}

const pct = (x) => `${Math.round(x * 100)} %`;

export default function RiskCard({ projectId }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(`${API_URL}/api/risk/${projectId}`
      // Si ton backend demande un token : ajoute
      // , { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
    )
      .then((res) => {
        if (!res.ok) throw new Error("Prédiction indisponible");
        return res.json();
      })
      .then((json) => !cancelled && setData(json))
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const box = {
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 16,
    maxWidth: 360,
    fontFamily: "system-ui, sans-serif",
  };

  if (loading) return <div style={box}>Analyse du risque…</div>;
  if (error) return <div style={box}>⚠️ {error}</div>;
  if (!data?.disponible) {
    return <div style={box}>{data?.raison || "Risque non disponible"}</div>;
  }

  const { label, color } = niveau(data.probabilite_retard);
  const ind = data.indicateurs;

  return (
    <div style={box}>
      <div style={{ fontSize: 13, color: "#6b7280" }}>Prédiction de retard</div>
      <div style={{ fontSize: 20, fontWeight: 600, color, margin: "4px 0 10px" }}>
        {label}
      </div>

      <div style={{ background: "#f3f4f6", borderRadius: 6, height: 8, overflow: "hidden" }}>
        <div
          style={{
            width: pct(data.probabilite_retard),
            background: color,
            height: "100%",
          }}
        />
      </div>
      <div style={{ fontSize: 13, marginTop: 6 }}>
        Probabilité de retard : <strong>{pct(data.probabilite_retard)}</strong>
      </div>

      <ul style={{ fontSize: 13, color: "#374151", paddingLeft: 18, marginTop: 12 }}>
        <li>Avancement : {pct(ind.pct_terminees)}</li>
        <li>Temps écoulé : {pct(ind.pct_temps_ecoule)}</li>
        <li>Tâches en retard : {ind.nb_en_retard} / {ind.nb_taches}</li>
        <li>Jours restants : {ind.jours_restants}</li>
      </ul>
    </div>
  );
}