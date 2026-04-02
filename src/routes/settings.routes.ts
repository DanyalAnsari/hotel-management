import { Router } from "express";
import * as settingsController from "@/controllers/admin/admin-settings.controller";

const router = Router();

router.get("/", settingsController.getSettingsHandler);
router.patch("/", settingsController.updateSettingsHandler);

export default router;
