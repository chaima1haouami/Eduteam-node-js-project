import { useEffect, useState } from "react";
import Icon from "./Icon";

const field =
  "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 outline-none transition focus:border-[#5B3FE0] focus:ring-4 focus:ring-[#5B3FE0]/20 disabled:bg-slate-100 disabled:text-slate-500";
const label = "block text-sm font-semibold text-slate-700";

// Formulaire de création / modification d'une tâche (US09, US10, US12)
export default function TaskModal({
  task,
  members = [],
  isManager,
  saving,
  defaultDueDate = "",
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(
    task
      ? {
          title: task.title,
          description: task.description || "",
          status: task.status,
          priority: task.priority,
          dueDate: task.dueDate ? task.dueDate.slice(0, 10) : "",
          assignee: task.assignee?._id || "",
        }
      : {
          title: "",
          description: "",
          status: "todo",
          priority: "medium",
          dueDate: defaultDueDate,
          assignee: "",
        }
  );

  // Un non-chef qui modifie une tâche ne peut changer que le statut
  const statusOnly = Boolean(task) && !isManager;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  // Fermeture avec la touche Échap
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = (e) => {
    e.preventDefault();
    if (statusOnly) {
      onSubmit({ status: form.status });
      return;
    }
    const body = {
      title: form.title,
      description: form.description,
      status: form.status,
      priority: form.priority,
      dueDate: form.dueDate || null,
    };
    if (isManager) body.assignee = form.assignee || null;
    onSubmit(body);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1464]/50 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-7"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h3 id="task-modal-title" className="pd-title text-xl font-extrabold text-[#1B1464]">
              {task ? "Modifier la tâche" : "Nouvelle tâche"}
            </h3>
            {statusOnly && (
              <p className="mt-1 text-sm text-slate-500">
                Vous pouvez seulement changer le statut de cette tâche.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <Icon name="x" />
          </button>
        </div>

        <div className="space-y-4">
          <label className={label}>
            Titre
            <input
              required
              autoFocus
              maxLength={120}
              placeholder="Ex. : Rédiger le cahier des charges"
              className={field}
              value={form.title}
              onChange={set("title")}
              disabled={statusOnly}
            />
          </label>

          <label className={label}>
            Description <span className="font-normal text-slate-400">(optionnelle)</span>
            <textarea
              rows={3}
              className={field}
              value={form.description}
              onChange={set("description")}
              disabled={statusOnly}
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className={label}>
              Priorité
              <select className={field} value={form.priority} onChange={set("priority")} disabled={statusOnly}>
                <option value="low">Basse</option>
                <option value="medium">Moyenne</option>
                <option value="high">Haute</option>
              </select>
            </label>
            <label className={label}>
              Échéance
              <input type="date" className={field} value={form.dueDate} onChange={set("dueDate")} disabled={statusOnly} />
            </label>
            <label className={label}>
              Statut
              <select className={field} value={form.status} onChange={set("status")}>
                <option value="todo">À faire</option>
                <option value="in_progress">En cours</option>
                <option value="done">Terminé</option>
              </select>
            </label>
            {isManager && (
              <label className={label}>
                Attribuée à
                <select className={field} value={form.assignee} onChange={set("assignee")}>
                  <option value="">Non attribuée</option>
                  {members
                    .filter((m) => m.user)
                    .map((m) => (
                      <option key={m.user._id} value={m.user._id}>
                        {m.user.nom}
                      </option>
                    ))}
                </select>
              </label>
            )}
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-5 py-2.5 font-semibold text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-50"
          >
            Annuler
          </button>
          <button
            disabled={saving}
            className="rounded-xl bg-[#1B1464] px-6 py-2.5 font-semibold text-white transition hover:bg-[#2a1f9a] disabled:opacity-60"
          >
            {saving ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </form>
    </div>
  );
}