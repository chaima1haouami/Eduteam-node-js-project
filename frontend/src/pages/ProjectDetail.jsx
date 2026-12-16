import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "../services/api";
import Icon from "../components/Icon";
import TaskBoard from "../components/TaskBoard";
import ProjectCalendar from "../components/ProjectCalendar";
import ProjectFiles from "./ProjectFiles";
import ProjectChat from "../components/ProjectChat";
import SupervisorComments from "../components/SupervisorComments";
import AiAssistant from "../components/AiAssistant";
import RiskCard from "../components/RiskCard";

const roleLabel = { chef: "Chef de projet", membre: "Membre", encadrant: "Encadrant" };
const AVATAR_COLORS = ["#FFD23F", "#7DD3FC", "#F9A8D4", "#86EFAC", "#C4B5FD"];
const CARD = "rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200/70 sm:p-8";
const DAY = 86400000;

const TABS = [
  { id: "apercu", label: "Vue d'ensemble", icon: "layout" },
  { id: "taches", label: "Tâches", icon: "tasks" },
  { id: "calendrier", label: "Calendrier", icon: "calendar" },
  { id: "discussion", label: "Discussion", icon: "chat" },
  { id: "fichiers", label: "Fichiers", icon: "files" },
  { id: "encadrement", label: "Encadrement", icon: "cap" },
  { id: "assistant", label: "Assistant IA", icon: "sparkles" },
  { id: "risque", label: "Risque de retard", icon: "sparkles" }, // réservé chef + encadrant
  { id: "equipe", label: "Équipe", icon: "users" },
];

const initials = (nom = "") =>
  nom
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?";

const formatDate = (d) => new Date(d).toLocaleDateString("fr-FR");
const todayKey = () => new Date().toISOString().slice(0, 10);

function Avatar({ nom, index, size = "h-10 w-10 text-sm" }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-bold text-[#1B1464] ${size}`}
      style={{ background: AVATAR_COLORS[index % AVATAR_COLORS.length] }}
      aria-hidden="true"
    >
      {initials(nom)}
    </span>
  );
}

/* ---------- Onglet « Vue d'ensemble » ---------- */
function Overview({ project, tasks, members, onGo }) {
  const total = tasks.length;
  const todo = tasks.filter((t) => t.status === "todo").length;
  const doing = tasks.filter((t) => t.status === "in_progress").length;
  const done = tasks.filter((t) => t.status === "done").length;
  const late = tasks.filter((t) => t.status !== "done" && t.dueDate && String(t.dueDate).slice(0, 10) < todayKey()).length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);

  const upcoming = tasks
    .filter((t) => t.status !== "done" && t.dueDate)
    .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)))
    .slice(0, 5);

  const stats = [
    { label: "À faire", value: todo, cls: "bg-slate-100 text-slate-700" },
    { label: "En cours", value: doing, cls: "bg-amber-50 text-amber-800" },
    { label: "Terminées", value: done, cls: "bg-emerald-50 text-emerald-800" },
    { label: "En retard", value: late, cls: "bg-red-50 text-red-700" },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
      <div className="space-y-6">
        <section className={CARD}>
          <div className="mb-3 flex items-end justify-between gap-3">
            <h2 className="pd-title text-xl font-extrabold text-[#1B1464]">Avancement</h2>
            <span className="pd-title text-3xl font-extrabold text-[#5B3FE0]">{percent} %</span>
          </div>
          <div
            className="h-3 overflow-hidden rounded-full bg-[#F7F6FF]"
            role="progressbar"
            aria-label="Avancement du projet"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full rounded-full bg-[#5B3FE0] transition-all duration-500" style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-2 text-sm text-slate-500">
            {done} tâche{done > 1 ? "s" : ""} terminée{done > 1 ? "s" : ""} sur {total}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {stats.map((s) => (
              <button
                key={s.label}
                onClick={() => onGo("taches")}
                className={`rounded-2xl p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md ${s.cls}`}
              >
                <p className="pd-title text-3xl font-extrabold">{s.value}</p>
                <p className="text-sm font-medium">{s.label}</p>
              </button>
            ))}
          </div>
        </section>

        <section className={CARD}>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="pd-title text-xl font-extrabold text-[#1B1464]">Prochaines échéances</h2>
            <button onClick={() => onGo("calendrier")} className="text-sm font-semibold text-[#5B3FE0] hover:underline">
              Voir le calendrier
            </button>
          </div>
          {upcoming.length === 0 ? (
            <p className="rounded-xl bg-[#F7F6FF] px-4 py-6 text-center text-sm text-slate-500">
              Aucune échéance à venir.
            </p>
          ) : (
            <ul className="space-y-2">
              {upcoming.map((t) => {
                const isLate = String(t.dueDate).slice(0, 10) < todayKey();
                return (
                  <li key={t._id} className="flex items-center justify-between gap-3 rounded-xl bg-[#F7F6FF] p-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#1B1464]">{t.title}</p>
                      <p className="truncate text-xs text-slate-500">{t.assignee?.nom || "Non attribuée"}</p>
                    </div>
                    <span
                      className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                        isLate ? "bg-red-100 text-red-700" : "bg-white text-slate-600"
                      }`}
                    >
                      <Icon name="calendar" className="h-3.5 w-3.5" />
                      {formatDate(t.dueDate)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <div className="space-y-6">
        <section className={CARD}>
          <h2 className="pd-title mb-2 text-lg font-extrabold text-[#1B1464]">À propos</h2>
          <p className="text-sm leading-relaxed text-slate-600">{project.description || "Pas de description."}</p>
        </section>

        <section className={CARD}>
          <h2 className="pd-title mb-4 text-lg font-extrabold text-[#1B1464]">Équipe ({members.length})</h2>
          <ul className="space-y-3">
            {members.slice(0, 5).map((m, i) => (
              <li key={m._id} className="flex items-center gap-3">
                <Avatar nom={m.user.nom} index={i} size="h-9 w-9 text-xs" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{m.user.nom}</p>
                  <p className="text-xs text-slate-500">{roleLabel[m.role]}</p>
                </div>
              </li>
            ))}
          </ul>
          <button onClick={() => onGo("equipe")} className="mt-4 text-sm font-semibold text-[#5B3FE0] hover:underline">
            {members.length > 5 ? `Voir les ${members.length} membres` : "Gérer l'équipe"}
          </button>
        </section>
      </div>
    </div>
  );
}

export default function ProjectDetail() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const me = useSelector((state) => state.auth.user);
  const [searchParams, setSearchParams] = useSearchParams();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState(null); // { type: "ok" | "err", text }

  const requested = searchParams.get("tab");
  const goTab = (id) => setSearchParams({ tab: id }, { replace: true });

  const { data, isLoading, error } = useQuery({
    queryKey: ["project", projectId],
    queryFn: async () => (await api.get(`/projects/${projectId}`)).data,
  });

  // Même clé que TaskBoard et ProjectCalendar : les trois restent synchronisés
  const { data: taskData } = useQuery({
    queryKey: ["tasks", projectId],
    queryFn: async () => (await api.get(`/projects/${projectId}/tasks`)).data,
  });
  const tasks = Array.isArray(taskData) ? taskData : taskData?.tasks || [];

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["project", projectId] });
  const errText = (err) => err.response?.data?.message || "Erreur";

  const invite = useMutation({
    mutationFn: () => api.post(`/projects/${projectId}/members`, { email }),
    onSuccess: () => {
      setEmail("");
      setMessage({ type: "ok", text: "Membre ajouté" });
      refresh();
    },
    onError: (err) => setMessage({ type: "err", text: errText(err) }),
  });

  const changeRole = useMutation({
    mutationFn: ({ userId, role }) => api.put(`/projects/${projectId}/members/${userId}`, { role }),
    onSuccess: () => { setMessage(null); refresh(); },
    onError: (err) => setMessage({ type: "err", text: errText(err) }),
  });

  const removeMember = useMutation({
    mutationFn: (userId) => api.delete(`/projects/${projectId}/members/${userId}`),
    onSuccess: () => { setMessage(null); refresh(); },
    onError: (err) => setMessage({ type: "err", text: errText(err) }),
  });

  const archive = useMutation({
    mutationFn: (statut) => api.put(`/projects/${projectId}`, { statut }),
    onSuccess: () => { refresh(); queryClient.invalidateQueries({ queryKey: ["projects"] }); },
  });

  const deleteProject = useMutation({
    mutationFn: () => api.delete(`/projects/${projectId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      navigate("/projects");
    },
  });

  if (isLoading)
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-40 animate-pulse rounded-3xl bg-[#1B1464]/10" />
        <div className="h-14 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="h-56 animate-pulse rounded-3xl bg-slate-200/70" />
      </div>
    );

  if (error)
    return (
      <div className={CARD}>
        <p role="alert" className="mb-3 text-red-700">{errText(error)}</p>
        <Link to="/projects" className="font-semibold text-[#5B3FE0] underline-offset-4 hover:underline">
          Retour aux projets
        </Link>
      </div>
    );

  const { project, monRole, members } = data;
  const isChef = monRole === "chef";
  const actif = project.statut === "actif";
  const myId = me?._id || me?.id;

  // Partie Machine Learning : visible uniquement par le chef de projet et l'encadrant
  const canSeeRisk = isChef || monRole === "encadrant" || me?.role === "encadrant";
  const visibleTabs = TABS.filter((t) => t.id !== "risque" || canSeeRisk);
  const tab = visibleTabs.some((t) => t.id === requested) ? requested : "apercu";

  // Échéance du projet
  let deadline = null;
  if (project.dateFin) {
    const left = Math.ceil((new Date(project.dateFin).getTime() - Date.now()) / DAY);
    deadline = {
      late: left < 0,
      label: left > 1 ? `${left} jours restants` : left === 1 ? "1 jour restant" : left === 0 ? "Dernier jour" : "Échéance dépassée",
    };
  }

  const badge = (id) => {
    if (id === "taches") return tasks.filter((t) => t.status !== "done").length || null;
    if (id === "equipe") return members.length;
    return null;
  };

  return (
    <div className="space-y-5">
      <Link
        to="/projects"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#5B3FE0] underline-offset-4 hover:underline"
      >
        <Icon name="left" className="h-4 w-4" /> Mes projets
      </Link>

      {/* En-tête du projet */}
      <section className="relative overflow-hidden rounded-3xl bg-[#1B1464] p-6 text-white sm:p-8">
        <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[#5B3FE0] opacity-50 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  actif ? "bg-[#86EFAC] text-[#14532d]" : "bg-white/20 text-white"
                }`}
              >
                {actif ? "Actif" : "Archivé"}
              </span>
              <span className="rounded-full bg-[#FFD23F] px-3 py-1 text-xs font-semibold text-[#1B1464]">
                Votre rôle : {roleLabel[monRole]}
              </span>
              {deadline && (
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    deadline.late ? "bg-red-400/90 text-white" : "bg-white/15 text-white"
                  }`}
                >
                  {deadline.label}
                </span>
              )}
            </div>
            <h1 className="pd-title text-3xl font-extrabold leading-tight sm:text-4xl">{project.titre}</h1>
            {(project.dateDebut || project.dateFin) && (
              <p className="mt-3 text-sm text-white/65">
                {project.dateDebut && formatDate(project.dateDebut)}
                {project.dateFin && ` → ${formatDate(project.dateFin)}`}
              </p>
            )}
          </div>

          {isChef && (
            <div className="flex gap-2">
              <button
                onClick={() => archive.mutate(actif ? "archive" : "actif")}
                disabled={archive.isPending}
                className="flex items-center gap-2 rounded-xl border border-white/30 px-4 py-2 text-sm font-semibold transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#FFD23F] disabled:opacity-60"
              >
                <Icon name="archive" className="h-4 w-4" />
                {actif ? "Archiver" : "Réactiver"}
              </button>
              <button
                onClick={() => window.confirm("Supprimer définitivement ce projet ?") && deleteProject.mutate()}
                className="flex items-center gap-2 rounded-xl border border-red-300/60 px-4 py-2 text-sm font-semibold text-red-200 transition hover:bg-red-500/20 focus-visible:outline-2 focus-visible:outline-red-300"
              >
                <Icon name="trash" className="h-4 w-4" />
                Supprimer
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Navigation du projet */}
      <nav aria-label="Sections du projet" className="overflow-x-auto rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200/70">
        <div role="tablist" className="flex min-w-max gap-1">
          {visibleTabs.map((t) => {
            const active = tab === t.id;
            const count = badge(t.id);
            return (
              <button
                key={t.id}
                role="tab"
                id={`onglet-${t.id}`}
                aria-selected={active}
                aria-controls="panneau-projet"
                onClick={() => goTab(t.id)}
                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-[#5B3FE0] ${
                  active ? "bg-[#1B1464] text-white shadow" : "text-slate-600 hover:bg-[#F7F6FF] hover:text-[#1B1464]"
                }`}
              >
                <Icon name={t.icon} className="h-4 w-4" />
                {t.label}
                {count != null && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      active ? "bg-white/20 text-white" : "bg-[#5B3FE0]/10 text-[#5B3FE0]"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Contenu de l'onglet actif */}
      <div id="panneau-projet" role="tabpanel" aria-labelledby={`onglet-${tab}`}>
        {tab === "apercu" && <Overview project={project} tasks={tasks} members={members} onGo={goTab} />}

        {tab === "taches" && <TaskBoard projectId={projectId} members={members} isManager={isChef} />}

        {tab === "calendrier" && <ProjectCalendar projectId={projectId} members={members} isManager={isChef} />}

        {tab === "discussion" && <ProjectChat projectId={projectId} />}

        {tab === "fichiers" && <ProjectFiles projectId={projectId} isManager={isChef} />}

        {tab === "encadrement" && (
          <SupervisorComments
            projectId={projectId}
            canComment={monRole === "encadrant" || me?.role === "encadrant"}
            myId={myId}
          />
        )}

        {tab === "assistant" && <AiAssistant projectId={projectId} />}

        {tab === "risque" && canSeeRisk && <RiskCard projectId={projectId} />}

        {tab === "equipe" && (
          <section className={CARD}>
            <h2 className="pd-title mb-4 text-xl font-extrabold text-[#1B1464]">Équipe ({members.length})</h2>

            {message && (
              <p
                role={message.type === "err" ? "alert" : "status"}
                className={`mb-4 rounded-xl px-4 py-3 text-sm ${
                  message.type === "ok" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
                }`}
              >
                {message.text}
              </p>
            )}

            <ul className="divide-y divide-slate-100">
              {members.map((m, i) => (
                <li key={m._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar nom={m.user.nom} index={i} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {m.user.nom}{" "}
                        {m.user._id === myId && <span className="text-xs font-medium text-[#5B3FE0]">(vous)</span>}
                      </p>
                      <p className="truncate text-sm text-slate-500">{m.user.email}</p>
                    </div>
                  </div>

                  {isChef ? (
                    <div className="flex items-center gap-3">
                      <select
                        value={m.role}
                        aria-label={`Rôle de ${m.user.nom}`}
                        onChange={(e) => changeRole.mutate({ userId: m.user._id, role: e.target.value })}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-[#5B3FE0] focus:ring-4 focus:ring-[#5B3FE0]/20"
                      >
                        <option value="chef">Chef de projet</option>
                        <option value="membre">Membre</option>
                        <option value="encadrant">Encadrant</option>
                      </select>
                      <button
                        onClick={() => window.confirm(`Retirer ${m.user.nom} ?`) && removeMember.mutate(m.user._id)}
                        className="rounded-md px-2 py-1 text-sm font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-500"
                      >
                        Retirer
                      </button>
                    </div>
                  ) : (
                    <span className="rounded-full bg-[#5B3FE0]/10 px-3 py-1 text-sm font-medium text-[#3b24b0]">
                      {roleLabel[m.role]}
                    </span>
                  )}
                </li>
              ))}
            </ul>

            {isChef && (
              <form
                onSubmit={(e) => { e.preventDefault(); setMessage(null); invite.mutate(); }}
                className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row"
              >
                <label htmlFor="invite-email" className="sr-only">Email de l'étudiant à inviter</label>
                <input
                  id="invite-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email de l'étudiant à inviter"
                  required
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-[#5B3FE0] focus:ring-4 focus:ring-[#5B3FE0]/20"
                />
                <button
                  disabled={invite.isPending}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#1B1464] px-6 py-3 font-semibold text-white transition hover:bg-[#2a1f9a] disabled:opacity-60"
                >
                  <Icon name="mail" className="h-4 w-4" />
                  {invite.isPending ? "Invitation..." : "Inviter"}
                </button>
              </form>
            )}
          </section>
        )}
      </div>
    </div>
  );
}