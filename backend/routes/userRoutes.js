import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { adminOnly } from "../middleware/adminOnly.js";
import {
  listUsers,
  changeRole,
  setStatus,
  decideSupervisor,
  resetPassword,
} from "../controllers/userController.js";

const router = Router();
router.use(protect, adminOnly);
router.get("/", listUsers);
router.patch("/:id/role", changeRole);
router.patch("/:id/status", setStatus);
router.patch("/:id/demande", decideSupervisor);
router.post("/:id/reset-password", resetPassword);
export default router;