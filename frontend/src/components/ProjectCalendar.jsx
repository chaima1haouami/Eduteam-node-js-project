import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import api from "../services/api";
import TaskModal from "./TaskModal";
import Icon from "./Icon";

const DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

const STATUS_STYLE = {
  todo: "bg-slate-100 text-slate-700",
  in_progress: "bg-amber-100 text-amber-800",
  done: "bg-emerald-100 text-emerald-800",
};
const STATUS_DOT = { todo: "bg-slate-400", in_progress: "bg-amber-400", done: "bg-emerald-500" };
const STATUS_LABEL = { todo: "À faire", in_progress: "En cours", done: "Terminée" };

const pad = (n) => String(n).padStart(2, "0");
const dayKey = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;

export default function ProjectCalendar({ projectId, members = [], isManager = false }) {
  const now = new Date();
  const todayKey = dayKey(now.getFullYear(), now.getMonth(), now.getDate());
  const queryClient = useQueryClient();

  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selected, setSelected] = useState(todayKey);
  const [showModal, setShowModal] = useState(false);

  // Même clé que TaskBoard : le calendrier suit les changements du Kanban
  const { data, isLoading, error } = useQuery({
    queryKey: ["tasks", projectId],
    queryFn: async () => (await api.get(`/projects/${projectId}/tasks`)).data,
  });

  const createTask = useMutation({
    mutationFn: (body) => api.post(`/projects/${projectId}/tasks`, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", projectId] });
      setShowModal(false);
    },
  });

  const tasks = Array.isArray(data) ? data : data?.tasks || [];

  // Regroupement des tâches par jour d'échéance
  const byDay = {};
  tasks.forEach((task) => {
    if (!task.dueDate) return;
    const key = String(task.dueDate).slice(0, 10);
    (byDay[key] = byDay[key] || []).push(task);
  });

  // Grille du mois (semaine commençant le lundi)
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [
    ...Array(offset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const monthLabel = new Date(year, month, 1).toLocaleDateString("fr-FR", {
    month: "long",
    year: "numeric",
  });

  const goMonth = (delta) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  const goToday = () => {
    setYear(now.getFullYear());
    setMonth(now.getMonth());
    setSelected(todayKey);
  };

  const isLate = (task) => task.status !== "done" && String(task.dueDate).slice(0, 10) < todayKey;

  const selectedTasks = byDay[selected] || [];
  const noDate = tasks.filter((t) => !t.dueDate).length;

  if (isLoading)
    return <div className="h-96 animate-pulse rounded-3xl bg-slate-200/70" aria-busy="true" />;

  if (error)
    return (
      <p role="alert" className="rounded-2xl bg-red-50 p-5 text-red-700">
        Impossible de charger le calendrier.
      </p>
    );

  const navBtn =
    "flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-50";

  return (
    <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200/70 sm:p-8">
      {/* En-tête */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="pd-title text-xl font-extrabold text-[#1B1464]">Calendrier du projet</h2>
          <p className="mt-1 text-sm text-slate-500">Les tâches apparaissent à leur date d'échéance.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => goMonth(-1)} className={navBtn} aria-label="Mois précédent">
            <Icon name="chevL" className="h-4 w-4" />
          </button>
          <span className="min-w-36 text-center font-semibold capitalize text-[#1B1464]">{monthLabel}</span>
          <button onClick={() => goMonth(1)} className={navBtn} aria-label="Mois suivant">
            <Icon name="chevR" className="h-4 w-4" />
          </button>
          <button
            onClick={goToday}
            className="rounded-xl bg-[#FFD23F] px-4 py-2 text-sm font-semibold text-[#1B1464] transition hover:brightness-95"
          >
            Aujourd'hui
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        {/* Grille du mois */}
        <div>
          <div className="mb-1 grid grid-cols-7 gap-1.5 text-center text-xs font-semibold uppercase tracking-wide text-slate-400">
            {DAYS.map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((day, i) => {
              if (!day) return <div key={`empty-${i}`} className="min-h-14 rounded-xl bg-slate-50/60 sm:min-h-24" />;

              const key = dayKey(year, month, day);
              const dayTasks = byDay[key] || [];
              const isToday = key === todayKey;
              const isSelected = key === selected;

              return (
                <button
                  key={key}
                  onClick={() => setSelected(key)}
                  aria-label={`${day} ${monthLabel}, ${dayTasks.length} tâche${dayTasks.length > 1 ? "s" : ""}`}
                  aria-pressed={isSelected}
                  className={`min-h-14 rounded-xl p-1.5 text-left align-top ring-1 transition sm:min-h-24 ${
                    isSelected
                      ? "bg-[#5B3FE0]/5 ring-2 ring-[#5B3FE0]"
                      : "bg-white ring-slate-200 hover:bg-[#F7F6FF]"
                  }`}
                >
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                      isToday ? "bg-[#1B1464] text-white" : "text-slate-700"
                    }`}
                  >
                    {day}
                  </span>

                  {/* Écran large : titres des tâches */}
                  <div className="hidden sm:block">
                    {dayTasks.slice(0, 2).map((task) => (
                      <div
                        key={task._id}
                        className={`mt-1 truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                          isLate(task) ? "bg-red-100 text-red-800" : STATUS_STYLE[task.status] || STATUS_STYLE.todo
                        }`}
                      >
                        {task.title}
                      </div>
                    ))}
                    {dayTasks.length > 2 && (
                      <div className="mt-1 text-[11px] text-slate-500">+{dayTasks.length - 2} autre{dayTasks.length - 2 > 1 ? "s" : ""}</div>
                    )}
                  </div>

                  {/* Mobile : simples points */}
                  <div className="mt-1 flex flex-wrap gap-0.5 sm:hidden">
                    {dayTasks.slice(0, 3).map((task) => (
                      <span
                        key={task._id}
                        className={`h-1.5 w-1.5 rounded-full ${isLate(task) ? "bg-red-500" : STATUS_DOT[task.status] || "bg-slate-400"}`}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Légende */}
          <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600">
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-slate-400" /> À faire</span>
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-amber-400" /> En cours</span>
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Terminée</span>
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-red-500" /> En retard</span>
          </div>
        </div>

        {/* Détail du jour sélectionné */}
        <aside className="rounded-2xl bg-[#F7F6FF] p-4" aria-label="Détail du jour">
          <h3 className="pd-title font-bold capitalize text-[#1B1464]">
            {new Date(`${selected}T12:00:00`).toLocaleDateString("fr-FR", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </h3>

          <button
            onClick={() => setShowModal(true)}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B1464] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2a1f9a]"
          >
            <Icon name="plus" className="h-4 w-4" />
            Ajouter une tâche ce jour
          </button>

          {selectedTasks.length === 0 ? (
            <p className="mt-4 rounded-xl bg-white px-3 py-6 text-center text-sm text-slate-500">
              Aucune échéance ce jour-là.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {selectedTasks.map((task) => (
                <li key={task._id} className="rounded-xl bg-white p-3 shadow-sm">
                  <p className="font-semibold text-[#1B1464]">{task.title}</p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p className="truncate text-xs text-slate-500">
                      {task.assignee?.nom ? task.assignee.nom : "Non attribuée"}
                    </p>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        isLate(task) ? "bg-red-100 text-red-800" : STATUS_STYLE[task.status] || STATUS_STYLE.todo
                      }`}
                    >
                      {isLate(task) ? "En retard" : STATUS_LABEL[task.status] || task.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {noDate > 0 && (
            <p className="mt-4 text-xs text-slate-500">
              {noDate} tâche{noDate > 1 ? "s" : ""} sans échéance (non affichée{noDate > 1 ? "s" : ""} ici).
            </p>
          )}

          {createTask.isError && (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {createTask.error?.response?.data?.message || "Erreur lors de la création de la tâche."}
            </p>
          )}
        </aside>
      </div>

      {showModal && (
        <TaskModal
          task={null}
          members={members}
          isManager={isManager}
          saving={createTask.isPending}
          defaultDueDate={selected}
          onClose={() => setShowModal(false)}
          onSubmit={(body) => createTask.mutate(body)}
        />
      )}
    </section>
  );
}