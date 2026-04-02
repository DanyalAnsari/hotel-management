import { Router } from "express";
import { createEnquiry, updateEnquiry, addFollowUp } from "@/controllers/enquiry/enquiry.controller";

const router = Router();

/**
 * POST /api/enquiries
 * Create a new enquiry with optional slot availability check
 */
router.post("/", createEnquiry);

/**
 * PATCH /api/enquiries/:id
 * Update an existing enquiry
 */
router.patch("/:id", updateEnquiry);

/**
 * POST /api/enquiries/:id/follow-ups
 * Add a follow-up contact record to an enquiry
 */
router.post("/:id/follow-ups", addFollowUp);

export default router;
