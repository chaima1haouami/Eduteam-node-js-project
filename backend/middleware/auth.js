import jwt from "jsonwebtoken";
import User from "../models/User.js";

export const protect = async (req, res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Non authentifié" });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: "Token invalide ou expiré" });
  }

  // On relit l'utilisateur en base : rôle à jour + compte éventuellement désactivé
  const user = await User.findById(payload.id).select("role actif mustChangePassword");
  if (!user) return res.status(401).json({ message: "Compte introuvable" });
  if (user.actif === false)
    return res.status(403).json({ message: "Compte désactivé. Contactez l'administrateur." });

  // Mot de passe temporaire : seules les routes /api/auth restent accessibles
  if (user.mustChangePassword && !req.originalUrl.startsWith("/api/auth")) {
    return res.status(403).json({
      message: "Vous devez d'abord choisir un nouveau mot de passe",
      code: "MUST_CHANGE_PASSWORD",
    });
  }

  req.user = { id: payload.id, role: user.role };
  next();
};

export const authorize =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Accès refusé" });
    }
    next();
  };