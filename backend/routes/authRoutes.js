import { Router } from "express";
import {
  register,
  login,
  me,
  updateProfile,
  changePassword,
  requestSupervisor,
  forgotPassword,
} from "../controllers/authController.js";
import { protect } from "../middleware/auth.js";
import { rateLimit } from "../middleware/rateLimit.js";

const router = Router();

// Au plus 5 demandes « mot de passe oublié » par adresse IP et par 15 minutes
const forgotLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: "Trop de demandes. Réessayez dans quelques minutes.",
});

router.post("/register", register);
router.post("/login", login);
router.post("/forgot-password", forgotLimiter, forgotPassword);

router.get("/me", protect, me);
router.patch("/profile", protect, updateProfile);
router.patch("/password", protect, changePassword);
router.post("/demande-encadrant", protect, requestSupervisor);

export default router;