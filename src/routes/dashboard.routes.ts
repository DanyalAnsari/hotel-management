import { Router } from "express";
import { getDashboard } from "@/controllers/dashboard/dashboard.controller";

const router = Router();

/**
 * GET /api/dashboard
 * Manager dashboard with today's events, alerts, upcoming stats, and monthly summary
 */
router.get("/", getDashboard);

export default router;
