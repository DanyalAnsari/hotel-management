import { Router } from "express";
import * as userController from "@/controllers/admin/admin-users.controller";

const router = Router();

router.post("/", userController.createUserHandler);
router.get("/", userController.listUsersHandler);
router.get("/:id", userController.getUserHandler);
router.patch("/:id", userController.updateUserHandler);
router.delete("/:id", userController.deactivateUserHandler);
router.post("/:id/reset-password", userController.resetPasswordHandler);

export default router;
