import crypto from "crypto";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import User from "../models/User.js";
import ProjectMember from "../models/ProjectMember.js";
import {
  sendRoleChangedEmail,
  sendSupervisorDecisionEmail,
  sendTempPasswordEmail,
} from "../services/mailer.js";

// Liste des utilisateurs + nombre de projets de chacun (en cours / archivés)
export const listUsers = async (req, res) => {
  const [users, counts] = await Promise.all([
    User.find().select("-password").sort({ createdAt: -1 }).lean(),
    ProjectMember.aggregate([
      { $lookup: { from: "projects", localField: "project", foreignField: "_id", as: "p" } },
      { $unwind: "$p" },
      {
        $group: {
          _id: "$user",
          total: { $sum: 1 },
          actifs: { $sum: { $cond: [{ $eq: ["$p.statut", "archive"] }, 0, 1] } },
        },
      },
    ]),
  ]);

  const byUser = Object.fromEntries(counts.map((c) => [String(c._id), c]));
  res.json(
    users.map((u) => {
      const c = byUser[String(u._id)] || { total: 0, actifs: 0 };
      return { ...u, projetsActifs: c.actifs, projetsArchives: c.total - c.actifs };
    })
  );
};

export const changeRole = async (req, res) => {
  const { role } = req.body;
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ message: "Identifiant invalide" });
  if (!["etudiant", "encadrant", "admin"].includes(role))
    return res.status(400).json({ message: "Rôle invalide" });
  if (req.params.id === String(req.user.id))
    return res.status(400).json({ message: "Tu ne peux pas changer ton propre rôle" });

  const before = await User.findById(req.params.id).select("role");
  if (!before) return res.status(404).json({ message: "Utilisateur introuvable" });
  const oldRole = before.role;

  const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true }).select("-password");

  if (oldRole !== role) {
    sendRoleChangedEmail({ user, oldRole, newRole: role }).catch((err) =>
      console.error("Email de changement de rôle non envoyé :", err.message)
    );
  }

  res.json(user);
};

// Activer / désactiver un compte
export const setStatus = async (req, res) => {
  const { actif } = req.body;
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ message: "Identifiant invalide" });
  if (typeof actif !== "boolean")
    return res.status(400).json({ message: "Valeur « actif » invalide" });
  if (req.params.id === String(req.user.id))
    return res.status(400).json({ message: "Tu ne peux pas désactiver ton propre compte" });

  const user = await User.findByIdAndUpdate(req.params.id, { actif }, { new: true }).select("-password");
  if (!user) return res.status(404).json({ message: "Utilisateur introuvable" });
  res.json(user);
};

// Accepter ou refuser une demande de rôle d'encadrant
export const decideSupervisor = async (req, res) => {
  const { decision } = req.body;
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ message: "Identifiant invalide" });
  if (!["accepter", "refuser"].includes(decision))
    return res.status(400).json({ message: "Décision invalide" });

  const accepted = decision === "accepter";
  const user = await User.findOneAndUpdate(
    { _id: req.params.id, demandeRole: "en_attente" },
    accepted ? { role: "encadrant", demandeRole: "" } : { demandeRole: "refusee" },
    { new: true }
  ).select("-password");

  if (!user) return res.status(404).json({ message: "Aucune demande en attente pour cet utilisateur" });

  sendSupervisorDecisionEmail({ user, accepted }).catch((err) =>
    console.error("Email de décision non envoyé :", err.message)
  );

  res.json(user);
};

// Mot de passe temporaire : 10 caractères sans symboles ambigus (pas de 0/O, 1/l/I)
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
export const generateTempPassword = () =>
  Array.from({ length: 10 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join("");

// Réinitialiser le mot de passe d'un utilisateur (demande « mot de passe oublié »)
// Le mot de passe temporaire est affiché une seule fois à l'admin et envoyé par email.
export const resetPassword = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ message: "Identifiant invalide" });
  if (req.params.id === String(req.user.id))
    return res.status(400).json({ message: "Utilisez votre page profil pour changer votre mot de passe" });

  const tempPassword = generateTempPassword();
  const user = await User.findByIdAndUpdate(
    req.params.id,
    {
      password: await bcrypt.hash(tempPassword, 10),
      mustChangePassword: true,
      resetDemande: null,
    },
    { new: true }
  ).select("-password");
  if (!user) return res.status(404).json({ message: "Utilisateur introuvable" });

  let emailEnvoye = false;
  try {
    await sendTempPasswordEmail({ user, tempPassword });
    emailEnvoye = true;
  } catch (err) {
    console.error("Email de mot de passe temporaire non envoyé :", err.message);
  }

  res.json({ user, motDePasseTemporaire: tempPassword, emailEnvoye });
};