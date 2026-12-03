import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { adminOnly } from "../middleware/adminOnly.js";
import { getStats, listProjects } from "../controllers/adminController.js";

const router = Router();
router.use(protect, adminOnly);
router.get("/stats", getStats);
router.get("/projects", listProjects);
export default router;