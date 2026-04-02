import { Router } from "express";
import * as hallController from "@/controllers/admin/admin-halls.controller";

const router = Router();

router.post("/", hallController.createHallHandler);
router.get("/", hallController.listHallsHandler);
router.get("/:id", hallController.getHallHandler);
router.patch("/:id", hallController.updateHallHandler);
router.delete("/:id", hallController.deactivateHallHandler);

export default router;
