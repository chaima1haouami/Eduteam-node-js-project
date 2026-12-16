import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    nom: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6 },
    filiere: { type: String, trim: true },
    photo: { type: String, default: "" },
    role: {
      type: String,
      enum: ["etudiant", "encadrant", "admin"],
      default: "etudiant",
    },
    // false = compte désactivé par l'admin (connexion impossible)
    actif: { type: Boolean, default: true },

    // Demande du rôle « encadrant » : "" (aucune), "en_attente" ou "refusee"
    demandeRole: { type: String, enum: ["", "en_attente", "refusee"], default: "" },

    // Date de la demande de réinitialisation du mot de passe (null = aucune demande)
    resetDemande: { type: Date, default: null },

    // true = mot de passe temporaire : l'utilisateur doit en choisir un nouveau
    mustChangePassword: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);