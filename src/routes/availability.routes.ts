import { Router } from "express";
import * as availabilityController from "@/controllers/enquiry/availability.controller";

const router = Router();

router.get("/check", availabilityController.checkAvailabilityForDate);
router.get("/calendar", availabilityController.checkAvailabilityForMonth);
router.get("/all-halls", availabilityController.checkAvailabilityForAllHalls);

export default router;
