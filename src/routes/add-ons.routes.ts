import { Router } from "express";
import * as addOnController from "@/controllers/admin/admin-add-ons.controller";

const router = Router();

router.post("/", addOnController.createAddOnHandler);
router.get("/", addOnController.listAddOnsHandler);
router.get("/:id", addOnController.getAddOnHandler);
router.patch("/:id", addOnController.updateAddOnHandler);
router.delete("/:id", addOnController.deactivateAddOnHandler);

export default router;
