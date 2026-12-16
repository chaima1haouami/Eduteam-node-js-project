import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import AdminShell from "../components/AdminShell";

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

const TONES = {
  dark: "bg-[#1B1464] text-white",
  yellow: "bg-[#FFD23F] text-[#1B1464]",
  violet: "bg-[#5B3FE0] text-white",
  light: "bg-white text-[#1B1464] ring-1 ring-slate-200",
};

function StatCard({ label, value, hint, tone = "light" }) {
  return (
    <div className={`rounded-3xl p-5 shadow-sm ${TONES[tone]}`}>
      <p className="text-sm font-medium opacity-80">{label}</p>
      <p className="admin-title mt-1 text-4xl font-extrabold">{value ?? "—"}</p>
      {hint && <p className="mt-1 text-xs opacity-70">{hint}</p>}
    </div>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/admin/stats")
      .then((r) => setStats(r.data))
      .catch((e) => setError(e.response?.data?.message || "Chargement impossible"))
      .finally(() => setLoading(false));
  }, []);

  const maxMois = Math.max(1, ...(stats?.parMois || []).map((m) => m.n));
  const demEncadrants = stats?.demandes?.encadrants || 0;
  const demMotsDePasse = stats?.demandes?.motsDePasse || 0;
  const demandes = demEncadrants + demMotsDePasse;

  return (
    <AdminShell
      back={false}
      title="Tableau de bord administrateur"
      subtitle="Vue d'ensemble de la plateforme."
    >
      {error && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-slate-500">Chargement…</p>
      ) : (
        stats && (
          <>
            {/* Demandes à traiter (affichées seulement s'il y en a) */}
            {demandes > 0 && (
              <Link
                to="/admin/users"
                className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200 transition hover:bg-amber-100/70"
              >
                <div>
                  <p className="font-semibold text-amber-900">
                    {demandes} demande{demandes > 1 ? "s" : ""} en attente
                  </p>
                  <p className="text-sm text-amber-800">
                    {demEncadrants} demande{demEncadrants > 1 ? "s" : ""} d'encadrant · {demMotsDePasse} mot
                    {demMotsDePasse > 1 ? "s" : ""} de passe oublié{demMotsDePasse > 1 ? "s" : ""}
                  </p>
                </div>
                <span className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-white">Traiter →</span>
              </Link>
            )}

            {/* Statistiques */}
            <section aria-label="Statistiques" className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <StatCard tone="dark" label="Projets créés" value={stats.projets.total} />
              <StatCard tone="violet" label="Projets en cours" value={stats.projets.actifs} />
              <StatCard tone="yellow" label="Projets archivés" value={stats.projets.archives} />
              <StatCard
                label="Utilisateurs"
                value={stats.users.total}
                hint={`dont ${stats.users.admins} admin · ${stats.users.desactives} compte(s) désactivé(s)`}
              />
              <StatCard label="Étudiants" value={stats.users.etudiants} />
              <StatCard label="Encadrants" value={stats.users.encadrants} />
            </section>

            {/* Graphique */}
            <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200/70">
              <h2 className="admin-title mb-4 text-lg font-bold text-[#1B1464]">
                Projets créés (6 derniers mois)
              </h2>
              <div className="flex items-end gap-3">
                {stats.parMois.map((m) => {
                  const [, mo] = m.mois.split("-");
                  return (
                    <div key={m.mois} className="flex flex-1 flex-col items-center gap-1">
                      <span className="text-xs font-semibold text-[#1B1464]">{m.n}</span>
                      <div
                        className="w-full rounded-t-lg bg-[#5B3FE0]"
                        style={{ height: Math.max(m.n ? 8 : 3, (m.n / maxMois) * 96) }}
                      />
                      <span className="text-xs text-slate-500">{MONTHS[Number(mo) - 1]}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )
      )}
    </AdminShell>
  );
}