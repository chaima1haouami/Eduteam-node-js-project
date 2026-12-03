import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import AdminShell from "../components/AdminShell";

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : "—");

export default function AdminProjects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("tous"); // tous | actif | archive

  useEffect(() => {
    api
      .get("/admin/projects")
      .then((r) => setProjects(r.data.projects))
      .catch((e) => setError(e.response?.data?.message || "Chargement impossible"))
      .finally(() => setLoading(false));
  }, []);

  const q = search.trim().toLowerCase();
  const visible = useMemo(
    () =>
      projects.filter(
        (p) =>
          (filter === "tous" || p.statut === filter) &&
          (!q || p.titre?.toLowerCase().includes(q) || p.createdBy?.nom?.toLowerCase().includes(q))
      ),
    [projects, filter, q]
  );

  return (
    <AdminShell
      title="Historique des projets"
      subtitle="Créations et projets archivés de la plateforme (sans leur contenu)."
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {[
            ["tous", "Tous"],
            ["actif", "En cours"],
            ["archive", "Archivés"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                filter === value
                  ? "bg-[#1B1464] text-white"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher un projet ou un créateur…"
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm outline-none transition focus:border-[#5B3FE0] focus:ring-4 focus:ring-[#5B3FE0]/20 sm:w-72"
        />
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-slate-500">Chargement…</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F7F6FF] text-slate-600">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Projet</th>
                <th className="px-5 py-3.5 font-semibold">Créé par</th>
                <th className="px-5 py-3.5 font-semibold">Date de création</th>
                <th className="px-5 py-3.5 font-semibold">Membres</th>
                <th className="px-5 py-3.5 font-semibold">Période</th>
                <th className="px-5 py-3.5 font-semibold">Statut</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    Aucun projet trouvé.
                  </td>
                </tr>
              )}
              {visible.map((p) => (
                <tr key={p._id} className="border-t border-slate-100 transition hover:bg-[#F7F6FF]/60">
                  <td className="px-5 py-4 font-semibold text-[#1B1464]">{p.titre}</td>
                  <td className="px-5 py-4">
                    <p className="text-slate-700">{p.createdBy?.nom || "—"}</p>
                    <p className="text-xs text-slate-500">{p.createdBy?.email}</p>
                  </td>
                  <td className="px-5 py-4 text-slate-600">{fmtDate(p.createdAt)}</td>
                  <td className="px-5 py-4 text-slate-600">{p.membres}</td>
                  <td className="px-5 py-4 text-slate-600">
                    {fmtDate(p.dateDebut)} → {fmtDate(p.dateFin)}
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        p.statut === "archive"
                          ? "bg-slate-100 text-slate-600"
                          : "bg-[#5B3FE0]/10 text-[#5B3FE0]"
                      }`}
                    >
                      {p.statut === "archive" ? "Archivé" : "En cours"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}