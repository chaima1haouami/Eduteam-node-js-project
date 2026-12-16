import User from "../models/User.js";
import Project from "../models/Project.js";
import ProjectMember from "../models/ProjectMember.js";

// Statistiques du tableau de bord
export const getStats = async (req, res) => {
  const since = new Date();
  since.setDate(1);
  since.setHours(0, 0, 0, 0);
  since.setMonth(since.getMonth() - 5); // 6 derniers mois

  const [roles, desactives, statuts, raw, demandesEncadrant, demandesMotDePasse] = await Promise.all([
    User.aggregate([{ $group: { _id: "$role", n: { $sum: 1 } } }]),
    User.countDocuments({ actif: false }),
    Project.aggregate([{ $group: { _id: "$statut", n: { $sum: 1 } } }]),
    Project.aggregate([
      { $match: { createdAt: { $gte: since } } },
      {
        $group: {
          _id: { y: { $year: "$createdAt" }, m: { $month: "$createdAt" } },
          n: { $sum: 1 },
        },
      },
    ]),
    User.countDocuments({ demandeRole: "en_attente" }),
    User.countDocuments({ resetDemande: { $ne: null } }),
  ]);

  const byRole = Object.fromEntries(roles.map((r) => [r._id, r.n]));
  const byStatut = Object.fromEntries(statuts.map((s) => [s._id, s.n]));

  const parMois = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(since.getFullYear(), since.getMonth() + i, 1);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const found = raw.find((r) => r._id.y === y && r._id.m === m);
    parMois.push({ mois: `${y}-${String(m).padStart(2, "0")}`, n: found?.n || 0 });
  }

  res.json({
    users: {
      total: roles.reduce((sum, r) => sum + r.n, 0),
      etudiants: byRole.etudiant || 0,
      encadrants: byRole.encadrant || 0,
      admins: byRole.admin || 0,
      desactives,
    },
    projets: {
      total: statuts.reduce((sum, s) => sum + s.n, 0),
      actifs: byStatut.actif || 0,
      archives: byStatut.archive || 0,
    },
    demandes: { encadrants: demandesEncadrant, motsDePasse: demandesMotDePasse },
    parMois,
  });
};

// Historique des créations + archives (liste de tous les projets, sans leur contenu)
export const listProjects = async (req, res) => {
  const projects = await Project.find()
    .populate("createdBy", "nom email")
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();

  const counts = await ProjectMember.aggregate([
    { $match: { project: { $in: projects.map((p) => p._id) } } },
    { $group: { _id: "$project", n: { $sum: 1 } } },
  ]);
  const membres = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));

  res.json({
    projects: projects.map((p) => ({ ...p, membres: membres[String(p._id)] || 0 })),
  });
};