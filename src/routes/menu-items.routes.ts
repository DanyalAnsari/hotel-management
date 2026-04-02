import { Router } from "express";
import * as menuItemController from "@/controllers/admin/admin-menu-items.controller";

const router = Router();

router.post("/", menuItemController.createMenuItemHandler);
router.get("/", menuItemController.listMenuItemsHandler);
router.get("/:id", menuItemController.getMenuItemHandler);
router.patch("/:id", menuItemController.updateMenuItemHandler);
router.delete("/:id", menuItemController.deactivateMenuItemHandler);

export default router;
