import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import api from "../services/api";
import AdminShell from "../components/AdminShell";

const ROLES = [
  { value: "etudiant", label: "Étudiant" },
  { value: "encadrant", label: "Encadrant" },
  { value: "admin", label: "Admin" },
];

const BADGE = {
  admin: "bg-[#1B1464] text-white",
  encadrant: "bg-[#FFD23F] text-[#1B1464]",
  etudiant: "bg-[#5B3FE0]/10 text-[#5B3FE0]",
};

const initials = (nom = "") =>
  nom
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

const fmtDate = (d) => new Date(d).toLocaleDateString("fr-FR");

// Cellule « Projets » : combien de projets en cours, ou « Sans projet »
function ProjectsCell({ user }) {
  if (user.role === "admin") return <span className="text-slate-400">—</span>;
  const actifs = user.projetsActifs || 0;
  const archives = user.projetsArchives || 0;

  if (actifs + archives === 0) {
    return (
      <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
        Sans projet
      </span>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={`rounded-full px-3 py-1 text-xs font-semibold ${
          actifs > 0 ? "bg-[#5B3FE0]/10 text-[#5B3FE0]" : "bg-slate-100 text-slate-600"
        }`}
      >
        {actifs > 0 ? `${actifs} en cours` : "Aucun en cours"}
      </span>
      {archives > 0 && (
        <span className="text-xs text-slate-500">
          {archives} archivé{archives > 1 ? "s" : ""}
        </span>
      )}
    </div>
  );
}

// Fenêtre affichant le mot de passe temporaire (une seule fois)
function TempPasswordModal({ result, onClose }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.mdp);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1464]/50 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="temp-title"
        className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl"
      >
        <h3 id="temp-title" className="admin-title text-xl font-extrabold text-[#1B1464]">
          Mot de passe réinitialisé
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          Compte de <strong>{result.nom}</strong> ({result.email})
        </p>

        <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-[#F7F6FF] p-4">
          <code className="select-all font-mono text-xl font-bold tracking-wider text-[#1B1464]">{result.mdp}</code>
          <button
            type="button"
            onClick={copy}
            className="shrink-0 rounded-xl bg-[#1B1464] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#2a1f9a]"
          >
            {copied ? "Copié ✓" : "Copier"}
          </button>
        </div>

        <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-slate-600">
          <li>
            {result.emailEnvoye
              ? `Un email contenant ce mot de passe a été envoyé à ${result.email}.`
              : "L'email n'a pas pu être envoyé : communiquez ce mot de passe à l'utilisateur vous-même."}
          </li>
          <li>Il ne sera plus affiché après la fermeture de cette fenêtre.</li>
          <li>L'utilisateur devra choisir un nouveau mot de passe dès sa prochaine connexion.</li>
        </ul>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-xl bg-[#FFD23F] px-4 py-3 font-semibold text-[#1B1464] transition hover:brightness-95"
        >
          J'ai noté le mot de passe
        </button>
      </div>
    </div>
  );
}

export default function AdminUsers() {
  const me = useSelector((state) => state.auth.user);
  const myId = me?._id || me?.id;

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(null);
  const [search, setSearch] = useState("");
  const [onlyFree, setOnlyFree] = useState(false); // uniquement les comptes sans projet
  const [tempResult, setTempResult] = useState(null);

  useEffect(() => {
    api
      .get("/users")
      .then((r) => setUsers(r.data))
      .catch((e) => setError(e.response?.data?.message || "Chargement impossible"))
      .finally(() => setLoading(false));
  }, []);

  // Met à jour une ligne sans perdre ses compteurs de projets
  const merge = (data) =>
    setUsers((list) => list.map((u) => (u._id === data._id ? { ...u, ...data } : u)));

  // Exécute une action sur un utilisateur (état « en cours » + gestion d'erreur)
  const run = async (id, action) => {
    setSaving(id);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e.response?.data?.message || "Modification impossible");
    } finally {
      setSaving(null);
    }
  };

  const changeRole = (user, role) => {
    if (role === user.role) return;
    if (!window.confirm(`Passer ${user.nom} en « ${role} » ?`)) return;
    run(user._id, async () => {
      const { data } = await api.patch(`/users/${user._id}/role`, { role });
      merge(data);
    });
  };

  const toggleActive = (user) => {
    const activer = user.actif === false;
    const question = activer
      ? `Réactiver le compte de ${user.nom} ?`
      : `Désactiver le compte de ${user.nom} ? Il ne pourra plus se connecter.`;
    if (!window.confirm(question)) return;
    run(user._id, async () => {
      const { data } = await api.patch(`/users/${user._id}/status`, { actif: activer });
      merge(data);
    });
  };

  // Demande d'encadrant : accepter ou refuser
  const decide = (user, decision) => {
    const question =
      decision === "accepter"
        ? `Accepter ${user.nom} comme encadrant ?`
        : `Refuser la demande d'encadrant de ${user.nom} ?`;
    if (!window.confirm(question)) return;
    run(user._id, async () => {
      const { data } = await api.patch(`/users/${user._id}/demande`, { decision });
      merge(data);
    });
  };

  // Mot de passe oublié : l'admin génère un mot de passe temporaire
  const resetPassword = (user) => {
    if (
      !window.confirm(
        `Réinitialiser le mot de passe de ${user.nom} ? Un mot de passe temporaire sera généré et l'ancien ne fonctionnera plus.`
      )
    )
      return;
    run(user._id, async () => {
      const { data } = await api.post(`/users/${user._id}/reset-password`);
      merge(data.user);
      setTempResult({
        nom: user.nom,
        email: user.email,
        mdp: data.motDePasseTemporaire,
        emailEnvoye: data.emailEnvoye,
      });
    });
  };

  const q = search.trim().toLowerCase();
  const visible = useMemo(
    () =>
      users.filter(
        (u) =>
          (!q || u.nom?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q)) &&
          (!onlyFree || (u.role !== "admin" && !u.projetsActifs && !u.projetsArchives))
      ),
    [users, q, onlyFree]
  );

  const freeCount = users.filter(
    (u) => u.role !== "admin" && !u.projetsActifs && !u.projetsArchives
  ).length;

  const supervisorRequests = users.filter((u) => u.demandeRole === "en_attente");
  const resetRequests = users.filter((u) => u.resetDemande);
  const pending = supervisorRequests.length + resetRequests.length;

  return (
    <AdminShell
      title="Gestion des utilisateurs"
      subtitle="Rôles, demandes, mots de passe et accès des comptes."
    >
      {error && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {/* Demandes en attente */}
      {pending > 0 && (
        <section
          aria-label="Demandes en attente"
          className="mb-6 rounded-2xl bg-amber-50 p-5 ring-1 ring-amber-200"
        >
          <h2 className="admin-title mb-3 text-lg font-bold text-amber-900">
            Demandes en attente ({pending})
          </h2>
          <ul className="space-y-2">
            {supervisorRequests.map((u) => (
              <li
                key={`sup-${u._id}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 shadow-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#1B1464]">{u.nom}</p>
                  <p className="truncate text-sm text-slate-500">
                    {u.email} · demande le rôle d'<strong>encadrant</strong>
                    {u.filiere ? ` · ${u.filiere}` : ""}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => decide(u, "accepter")}
                    disabled={saving === u._id}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                  >
                    Accepter
                  </button>
                  <button
                    onClick={() => decide(u, "refuser")}
                    disabled={saving === u._id}
                    className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-red-600 ring-1 ring-red-200 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    Refuser
                  </button>
                </div>
              </li>
            ))}

            {resetRequests.map((u) => (
              <li
                key={`rst-${u._id}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 shadow-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#1B1464]">{u.nom}</p>
                  <p className="truncate text-sm text-slate-500">
                    {u.email} · mot de passe oublié (demande du {fmtDate(u.resetDemande)})
                  </p>
                </div>
                <button
                  onClick={() => resetPassword(u)}
                  disabled={saving === u._id}
                  className="rounded-xl bg-[#1B1464] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#2a1f9a] disabled:opacity-50"
                >
                  Réinitialiser le mot de passe
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#5B3FE0]/10 px-3 py-1 text-sm font-semibold text-[#5B3FE0]">
            {users.length} utilisateur{users.length > 1 ? "s" : ""}
          </span>
          <button
            type="button"
            onClick={() => setOnlyFree((v) => !v)}
            aria-pressed={onlyFree}
            className={`rounded-full px-3 py-1 text-sm font-semibold transition ${
              onlyFree
                ? "bg-amber-500 text-white"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            Sans projet ({freeCount})
          </button>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher un nom ou un email…"
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm outline-none transition focus:border-[#5B3FE0] focus:ring-4 focus:ring-[#5B3FE0]/20 sm:w-72"
        />
      </div>

      {loading ? (
        <p className="text-slate-500">Chargement…</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F7F6FF] text-slate-600">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Utilisateur</th>
                <th className="px-5 py-3.5 font-semibold">Filière</th>
                <th className="px-5 py-3.5 font-semibold">Rôle</th>
                <th className="px-5 py-3.5 font-semibold">Projets</th>
                <th className="px-5 py-3.5 font-semibold">Statut</th>
                <th className="px-5 py-3.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    Aucun utilisateur trouvé.
                  </td>
                </tr>
              )}
              {visible.map((u) => {
                const isMe = u._id === myId;
                const inactif = u.actif === false;
                return (
                  <tr key={u._id} className="border-t border-slate-100 transition hover:bg-[#F7F6FF]/60">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1B1464] text-xs font-bold text-white">
                          {initials(u.nom)}
                        </span>
                        <div>
                          <p className="font-semibold text-[#1B1464]">
                            {u.nom}
                            {isMe && <span className="ml-2 text-xs font-medium text-slate-400">(vous)</span>}
                          </p>
                          <p className="text-slate-500">{u.email}</p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {u.demandeRole === "en_attente" && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                Demande d'encadrant
                              </span>
                            )}
                            {u.resetDemande && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                Mot de passe oublié
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-slate-600">{u.filiere || "—"}</td>
                    <td className="px-5 py-4">
                      <select
                        aria-label={`Rôle de ${u.nom}`}
                        className={`rounded-full border-0 px-3 py-1.5 text-xs font-semibold outline-none focus:ring-4 focus:ring-[#5B3FE0]/20 disabled:cursor-not-allowed disabled:opacity-60 ${BADGE[u.role]}`}
                        value={u.role}
                        disabled={isMe || saving === u._id}
                        onChange={(e) => changeRole(u, e.target.value)}
                      >
                        {ROLES.map((r) => (
                          <option key={r.value} value={r.value} className="bg-white text-slate-800">
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-5 py-4">
                      <ProjectsCell user={u} />
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          inactif ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {inactif ? "Désactivé" : "Actif"}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => toggleActive(u)}
                          disabled={isMe || saving === u._id}
                          className={`rounded-xl px-4 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                            inactif
                              ? "bg-emerald-600 text-white hover:bg-emerald-700"
                              : "bg-white text-red-600 ring-1 ring-red-200 hover:bg-red-50"
                          }`}
                        >
                          {inactif ? "Activer" : "Désactiver"}
                        </button>
                        <button
                          type="button"
                          onClick={() => resetPassword(u)}
                          disabled={isMe || saving === u._id}
                          className="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#1B1464] ring-1 ring-slate-300 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Mot de passe
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tempResult && <TempPasswordModal result={tempResult} onClose={() => setTempResult(null)} />}
    </AdminShell>
  );
}