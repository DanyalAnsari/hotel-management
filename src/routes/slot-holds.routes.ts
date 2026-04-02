import { Router } from "express";
import { createSlotHold } from "@/controllers/enquiry/slot-holds.controller";

const router = Router();

/**
 * POST /api/slot-holds
 * Create a new slot hold
 */
router.post("/", createSlotHold);

export default router;
