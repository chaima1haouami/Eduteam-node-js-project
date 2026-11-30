import { useState } from "react";
import { useSelector } from "react-redux";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import api from "../services/api";
import TaskModal from "./TaskModal";
import Icon from "./Icon";

const COLUMNS = [
  { id: "todo", title: "À faire", dot: "bg-slate-400" },
  { id: "in_progress", title: "En cours", dot: "bg-amber-400" },
  { id: "done", title: "Terminées", dot: "bg-emerald-500" },
];

const PRIORITY = {
  high: { label: "Haute", cls: "bg-red-50 text-red-700" },
  medium: { label: "Moyenne", cls: "bg-amber-50 text-amber-700" },
  low: { label: "Basse", cls: "bg-slate-100 text-slate-600" },
};

const AVATAR_COLORS = ["#FFD23F", "#7DD3FC", "#F9A8D4", "#86EFAC", "#C4B5FD"];

const initials = (nom = "") =>
  nom
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?";

const todayKey = () => new Date().toISOString().slice(0, 10);

export default function TaskBoard({ projectId, members = [], isManager = false }) {
  const me = useSelector((state) => state.auth.user);
  const myId = String(me?._id || me?.id || "");

  const [showModal, setShowModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [draggedId, setDraggedId] = useState(null);
  const [overColumn, setOverColumn] = useState(null);
  const [query, setQuery] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);

  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["tasks", projectId],
    queryFn: async () => (await api.get(`/projects/${projectId}/tasks`)).data,
  });

  const tasks = Array.isArray(data) ? data : data?.tasks || [];

  // Progression du projet (US22)
  const total = tasks.length;
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const percent = total === 0 ? 0 : Math.round((doneCount / total) * 100);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["tasks", projectId] });

  const saveTask = useMutation({
    mutationFn: (body) =>
      selectedTask
        ? api.patch(`/projects/${projectId}/tasks/${selectedTask._id}`, body)
        : api.post(`/projects/${projectId}/tasks`, body),
    onSuccess: () => {
      refresh();
      setShowModal(false);
      setSelectedTask(null);
    },
  });

  const moveTask = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/projects/${projectId}/tasks/${id}`, { status }),
    onSuccess: refresh,
  });

  const deleteTask = useMutation({
    mutationFn: (id) => api.delete(`/projects/${projectId}/tasks/${id}`),
    onSuccess: refresh,
  });

  const handleDrop = (e, columnId) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain") || draggedId;
    const task = tasks.find((t) => t._id === id);
    setDraggedId(null);
    setOverColumn(null);
    if (task && task.status !== columnId) moveTask.mutate({ id: task._id, status: columnId });
  };

  const q = query.trim().toLowerCase();
  const visible = tasks.filter(
    (t) =>
      (!onlyMine || String(t.assignee?._id) === myId) &&
      (!q || t.title?.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q))
  );

  const isLate = (t) => t.status !== "done" && t.dueDate && String(t.dueDate).slice(0, 10) < todayKey();

  const mutationError = saveTask.error || moveTask.error || deleteTask.error;

  if (isLoading)
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-28 animate-pulse rounded-3xl bg-slate-200/70" />
        <div className="h-64 animate-pulse rounded-3xl bg-slate-200/70" />
      </div>
    );

  if (error)
    return (
      <p role="alert" className="rounded-2xl bg-red-50 p-5 text-red-700">
        Impossible de charger les tâches.
      </p>
    );

  return (
    <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200/70 sm:p-8">
      {/* En-tête + progression */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="pd-title text-xl font-extrabold text-[#1B1464]">Tableau des tâches</h2>
          <p className="mt-1 text-sm text-slate-500">
            Glissez une carte d'une colonne à l'autre pour changer son statut.
          </p>
        </div>
        <button
          onClick={() => {
            setSelectedTask(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 rounded-xl bg-[#1B1464] px-4 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#2a1f9a] hover:shadow-lg hover:shadow-[#1B1464]/25"
        >
          <Icon name="plus" className="h-4 w-4" />
          Nouvelle tâche
        </button>
      </div>

      <div className="mt-5 rounded-2xl bg-[#F7F6FF] p-4">
        <div className="mb-2 flex justify-between text-sm">
          <span className="font-semibold text-[#1B1464]">Progression du projet</span>
          <span className="text-slate-600">
            {doneCount}/{total} terminée{doneCount > 1 ? "s" : ""} · {percent} %
          </span>
        </div>
        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-white"
          role="progressbar"
          aria-label="Progression du projet"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full rounded-full bg-[#5B3FE0] transition-all duration-500" style={{ width: `${percent}%` }} />
        </div>
      </div>

      {/* Recherche et filtre */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-52 flex-1 sm:max-w-xs">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
            <Icon name="search" className="h-4 w-4" />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une tâche…"
            aria-label="Rechercher une tâche"
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-[#5B3FE0] focus:ring-4 focus:ring-[#5B3FE0]/20"
          />
        </div>
        <button
          type="button"
          onClick={() => setOnlyMine((v) => !v)}
          aria-pressed={onlyMine}
          className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
            onlyMine ? "bg-[#1B1464] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
          }`}
        >
          Mes tâches
        </button>
      </div>

      {/* Colonnes Kanban */}
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        {COLUMNS.map((column) => {
          const items = visible.filter((t) => t.status === column.id);
          return (
            <div
              key={column.id}
              onDragOver={(e) => {
                e.preventDefault();
                if (overColumn !== column.id) setOverColumn(column.id);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setOverColumn(null);
              }}
              onDrop={(e) => handleDrop(e, column.id)}
              className={`min-h-56 rounded-2xl p-3 transition-colors ${
                overColumn === column.id ? "bg-[#5B3FE0]/10 ring-2 ring-[#5B3FE0]/40" : "bg-[#F7F6FF]"
              }`}
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <h3 className="flex items-center gap-2 font-semibold text-[#1B1464]">
                  <span className={`h-2.5 w-2.5 rounded-full ${column.dot}`} aria-hidden="true" />
                  {column.title}
                </h3>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  {items.length}
                </span>
              </div>

              {items.length === 0 && (
                <p className="rounded-xl border-2 border-dashed border-slate-200 px-3 py-8 text-center text-sm text-slate-400">
                  Aucune tâche
                </p>
              )}

              <div className="space-y-3">
                {items.map((task) => {
                  const prio = PRIORITY[task.priority] || PRIORITY.medium;
                  const late = isLate(task);
                  const idx = Math.max(0, members.findIndex((m) => m.user?._id === task.assignee?._id));
                  const canDelete =
                    isManager || String(task.createdBy?._id || task.createdBy) === myId;
                  return (
                    <article
                      key={task._id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", task._id);
                        e.dataTransfer.effectAllowed = "move";
                        setDraggedId(task._id);
                      }}
                      onDragEnd={() => {
                        setDraggedId(null);
                        setOverColumn(null);
                      }}
                      className={`group cursor-grab rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70 transition hover:shadow-md active:cursor-grabbing ${
                        draggedId === task._id ? "opacity-40" : ""
                      }`}
                    >
                      <div className="mb-2 flex flex-wrap items-center gap-1.5">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${prio.cls}`}>
                          {prio.label}
                        </span>
                        {late && (
                          <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-semibold text-red-700">
                            En retard
                          </span>
                        )}
                      </div>

                      <h4 className="font-semibold leading-snug text-[#1B1464]">{task.title}</h4>
                      {task.description && (
                        <p className="mt-1 line-clamp-2 text-sm text-slate-600">{task.description}</p>
                      )}

                      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="flex min-w-0 items-center gap-1.5">
                          {task.assignee ? (
                            <>
                              <span
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-[#1B1464]"
                                style={{ background: AVATAR_COLORS[idx % AVATAR_COLORS.length] }}
                                aria-hidden="true"
                              >
                                {initials(task.assignee.nom)}
                              </span>
                              <span className="truncate">{task.assignee.nom}</span>
                            </>
                          ) : (
                            "Non attribuée"
                          )}
                        </span>
                        {task.dueDate && (
                          <span className={`flex shrink-0 items-center gap-1 ${late ? "font-semibold text-red-600" : ""}`}>
                            <Icon name="calendar" className="h-3.5 w-3.5" />
                            {new Date(task.dueDate).toLocaleDateString("fr-FR")}
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex gap-1 border-t border-slate-100 pt-2 sm:opacity-0 sm:transition sm:focus-within:opacity-100 sm:group-hover:opacity-100">
                        <button
                          onClick={() => {
                            setSelectedTask(task);
                            setShowModal(true);
                          }}
                          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#5B3FE0] hover:bg-[#5B3FE0]/10"
                        >
                          <Icon name="edit" className="h-3.5 w-3.5" />
                          Modifier
                        </button>
                        {canDelete && (
                          <button
                            onClick={() => window.confirm("Supprimer cette tâche ?") && deleteTask.mutate(task._id)}
                            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                          >
                            <Icon name="trash" className="h-3.5 w-3.5" />
                            Supprimer
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {mutationError && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {mutationError.response?.data?.message || "Une erreur est survenue."}
        </p>
      )}

      {showModal && (
        <TaskModal
          task={selectedTask}
          members={members}
          isManager={isManager}
          saving={saveTask.isPending}
          onClose={() => {
            setShowModal(false);
            setSelectedTask(null);
          }}
          onSubmit={(body) => saveTask.mutate(body)}
        />
      )}
    </section>
  );
}