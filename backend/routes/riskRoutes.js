import express from "express";

// Imports compatibles avec un export par défaut ou un export nommé
import * as ProjectModule from "../models/Project.js";
import * as TaskModule from "../models/Task.js";
import * as MemberModule from "../models/ProjectMember.js";
import * as CommentModule from "../models/Comment.js";

const Project = ProjectModule.default || ProjectModule.Project;
const Task = TaskModule.default || TaskModule.Task;
const Member = MemberModule.default || MemberModule.ProjectMember;
const Comment = CommentModule.default || CommentModule.Comment;

const router = express.Router();

const ML_API_URL = process.env.ML_API_URL || "http://127.0.0.1:8000";
const DAY_MS = 24 * 60 * 60 * 1000;

const clamp = (x, min, max) => Math.min(Math.max(x, min), max);
const round3 = (x) => Math.round(x * 1000) / 1000;

/**
 * Calcule les 8 variables attendues par le modèle (même ordre que FEATURES dans pipeline.py).
 * Champs utilisés (à adapter si besoin) :
 *   Project : dateDebut, dateFin
 *   Task    : status ("done" quand terminée), dueDate
 */
function computeFeatures(project, tasks, nbMembres, nbCommentaires) {
  const now = Date.now();

  const nbTaches = tasks.length;
  const terminees = tasks.filter((t) => t.status === "done").length;
  const enRetard = tasks.filter(
    (t) => t.status !== "done" && t.dueDate && new Date(t.dueDate).getTime() < now
  ).length;

  const start = new Date(project.dateDebut).getTime();
  const end = new Date(project.dateFin).getTime();
  const duree = Math.max(end - start, DAY_MS);

  return {
    nb_taches: nbTaches,
    pct_terminees: round3(nbTaches ? terminees / nbTaches : 0),
    nb_en_retard: enRetard,
    jours_restants: Math.max(0, Math.ceil((end - now) / DAY_MS)),
    pct_temps_ecoule: round3(clamp((now - start) / duree, 0, 1)),
    nb_membres: nbMembres,
    taches_par_membre: round3(nbTaches / Math.max(nbMembres, 1)),
    nb_commentaires: nbCommentaires,
  };
}

// GET /api/risk/:projectId
// Montage : app.use("/api/risk", authMiddleware, riskRoutes);
router.get("/:projectId", async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId);
    if (!project) {
      return res.status(404).json({ message: "Projet introuvable" });
    }

    // Contrôle d'accès : chef de projet ou encadrant uniquement
    const userId = req.user?._id || req.user?.id;
    const member = await Member.findOne({ project: project._id, user: userId });

    const norm = (v) => String(v || "").toLowerCase();
    const roleMembre = norm(member?.role);
    const roleUser = norm(req.user?.role);
    console.log("DEBUG risque :", { userId, roleUser, roleMembre });

    const allowed =
      roleMembre.includes("chef") ||
      roleMembre.includes("encadrant") ||
      roleUser.includes("encadrant");
    if (!allowed) {
      return res
        .status(403)
        .json({ message: "Accès réservé au chef de projet et à l'encadrant" });
    }

    if (!project.dateDebut || !project.dateFin) {
      return res.json({
        disponible: false,
        raison: "Renseignez les dates du projet pour estimer le risque.",
      });
    }

    const [tasks, nbMembres, nbCommentaires] = await Promise.all([
      Task.find({ project: project._id }),
      Member.countDocuments({ project: project._id }),
      Comment.countDocuments({ project: project._id }),
    ]);

    if (tasks.length === 0) {
      return res.json({
        disponible: false,
        raison: "Aucune tâche : impossible d'évaluer le risque.",
      });
    }

    const features = computeFeatures(project, tasks, nbMembres, nbCommentaires);

    // Appel de FastAPI avec un délai maximum de 5 s
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    let mlResponse;
    try {
      mlResponse = await fetch(`${ML_API_URL}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(features),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    if (!mlResponse.ok) {
      const detail = await mlResponse.text();
      console.error("Erreur API ML :", mlResponse.status, detail);
      return res
        .status(502)
        .json({ message: "Le service de prédiction a renvoyé une erreur" });
    }

    const prediction = await mlResponse.json();

    return res.json({
      disponible: true,
      en_retard: prediction.en_retard,
      probabilite_retard: prediction.probabilite_retard,
      seuil: prediction.seuil,
      indicateurs: features,
    });
  } catch (err) {
    console.error("Erreur risque :", err);
    // Service ML éteint, trop lent, ou identifiant de projet invalide
    return res.status(503).json({ message: "Service de prédiction indisponible" });
  }
});

export default router;