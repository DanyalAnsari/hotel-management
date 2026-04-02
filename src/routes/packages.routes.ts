import { Router } from "express";
import * as packageController from "@/controllers/admin/admin-packages.controller";

const router = Router();

router.post("/", packageController.createPackageHandler);
router.get("/", packageController.listPackagesHandler);
router.get("/:id", packageController.getPackageHandler);
router.patch("/:id", packageController.updatePackageHandler);
router.delete("/:id", packageController.deactivatePackageHandler);

export default router;
