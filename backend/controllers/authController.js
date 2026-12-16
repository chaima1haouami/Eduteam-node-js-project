import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import Joi from "joi";
import User from "../models/User.js";
import { sendAdminAlertEmail } from "../services/mailer.js";

const registerSchema = Joi.object({
  nom: Joi.string().min(2).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
  filiere: Joi.string().allow(""),
  role: Joi.string().valid("etudiant", "encadrant"),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

const profileSchema = Joi.object({
  nom: Joi.string().trim().min(2).max(80).required(),
  filiere: Joi.string().trim().allow("").max(80),
});

const passwordSchema = Joi.object({
  currentPassword: Joi.string().required(),
  newPassword: Joi.string().min(6).max(100).required(),
});

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });

const publicUser = (u) => ({
  id: u._id,
  nom: u.nom,
  email: u.email,
  filiere: u.filiere,
  photo: u.photo,
  role: u.role,
  demandeRole: u.demandeRole || "",
  mustChangePassword: Boolean(u.mustChangePassword),
  createdAt: u.createdAt,
});

// Prévient tous les administrateurs par email (en arrière-plan, sans jamais bloquer)
function alertAdmins(titre, message) {
  User.find({ role: "admin", actif: { $ne: false } })
    .select("nom email")
    .then((admins) =>
      Promise.all(
        admins.map((admin) =>
          sendAdminAlertEmail({ user: admin, titre, message }).catch((err) =>
            console.error("Alerte admin non envoyée :", err.message)
          )
        )
      )
    )
    .catch((err) => console.error("Alerte admin impossible :", err.message));
}

export const register = async (req, res) => {
  const { error, value } = registerSchema.validate(req.body);
  if (error) return res.status(400).json({ message: error.details[0].message });

  const exists = await User.findOne({ email: value.email });
  if (exists) return res.status(409).json({ message: "Email déjà utilisé" });

  // Le rôle « encadrant » doit être validé par l'admin : le compte démarre
  // comme étudiant, avec une demande en attente.
  const wantsSupervisor = value.role === "encadrant";

  const hash = await bcrypt.hash(value.password, 10);
  const user = await User.create({
    ...value,
    role: "etudiant",
    demandeRole: wantsSupervisor ? "en_attente" : "",
    password: hash,
  });

  if (wantsSupervisor) {
    alertAdmins(
      "Nouvelle demande de rôle d'encadrant",
      `${user.nom} (${user.email}) souhaite devenir encadrant. Acceptez ou refusez sa demande dans « Gestion des utilisateurs ».`
    );
  }

  res.status(201).json({ token: signToken(user), user: publicUser(user) });
};

export const login = async (req, res) => {
  const { error, value } = loginSchema.validate(req.body);
  if (error) return res.status(400).json({ message: error.details[0].message });

  const user = await User.findOne({ email: value.email });
  if (!user) return res.status(401).json({ message: "Identifiants incorrects" });

  const ok = await bcrypt.compare(value.password, user.password);
  if (!ok) return res.status(401).json({ message: "Identifiants incorrects" });

  // Compte désactivé par l'administrateur
  if (user.actif === false)
    return res.status(403).json({ message: "Compte désactivé. Contactez l'administrateur." });

  res.json({ token: signToken(user), user: publicUser(user) });
};

export const me = async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ message: "Utilisateur introuvable" });
  res.json({ user: publicUser(user) });
};

// Modifier son profil (nom, filière)
export const updateProfile = async (req, res) => {
  const { error, value } = profileSchema.validate(req.body);
  if (error) return res.status(400).json({ message: error.details[0].message });

  const user = await User.findByIdAndUpdate(
    req.user.id,
    { nom: value.nom, filiere: value.filiere ?? "" },
    { new: true }
  );
  if (!user) return res.status(404).json({ message: "Utilisateur introuvable" });
  res.json({ user: publicUser(user) });
};

// Changer son mot de passe (obligatoire après une réinitialisation par l'admin)
export const changePassword = async (req, res) => {
  const { error, value } = passwordSchema.validate(req.body);
  if (error) return res.status(400).json({ message: error.details[0].message });

  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ message: "Utilisateur introuvable" });

  const ok = await bcrypt.compare(value.currentPassword, user.password);
  if (!ok) return res.status(400).json({ message: "Mot de passe actuel incorrect" });

  if (value.currentPassword === value.newPassword) {
    return res.status(400).json({ message: "Le nouveau mot de passe doit être différent de l'ancien" });
  }

  user.password = await bcrypt.hash(value.newPassword, 10);
  user.mustChangePassword = false;
  await user.save();

  res.json({ message: "Mot de passe modifié", user: publicUser(user) });
};

// Un étudiant demande à devenir encadrant (l'admin décide)
export const requestSupervisor = async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ message: "Utilisateur introuvable" });

  if (user.role !== "etudiant") {
    return res.status(400).json({ message: "Cette demande est réservée aux étudiants" });
  }
  if (user.demandeRole === "en_attente") {
    return res.status(409).json({ message: "Votre demande est déjà en attente" });
  }

  user.demandeRole = "en_attente";
  await user.save();

  alertAdmins(
    "Nouvelle demande de rôle d'encadrant",
    `${user.nom} (${user.email}) souhaite devenir encadrant. Acceptez ou refusez sa demande dans « Gestion des utilisateurs ».`
  );

  res.json({ user: publicUser(user) });
};

// Mot de passe oublié : on prévient l'administrateur, qui réinitialise le compte.
// La réponse est toujours la même, pour ne pas révéler si un email existe.
export const forgotPassword = async (req, res) => {
  const { error, value } = Joi.object({
    email: Joi.string().trim().lowercase().email().required(),
  }).validate(req.body);
  if (error) return res.status(400).json({ message: "Adresse email invalide" });

  const user = await User.findOne({ email: value.email });
  if (user && user.actif !== false) {
    user.resetDemande = new Date();
    await user.save();
    alertAdmins(
      "Demande de réinitialisation de mot de passe",
      `${user.nom} (${user.email}) a oublié son mot de passe. Réinitialisez-le dans « Gestion des utilisateurs ».`
    );
  }

  res.json({
    message:
      "Si un compte existe avec cet email, l'administrateur a été prévenu. Il vous communiquera un mot de passe temporaire.",
  });
};