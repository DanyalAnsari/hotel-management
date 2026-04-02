import { Request, Response } from "express";
import { validateAsync } from "@/shared/validations";
import {
  createUserSchema,
  updateUserSchema,
  resetPasswordSchema,
} from "@/shared/validations/schemas/admin-crud.schema";
import * as userService from "@/services/admin-users.service";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { z } from "zod";
import { Types } from "mongoose";

const idParamSchema = z.object({
  id: z.string().refine((val) => Types.ObjectId.isValid(val), "Invalid ID"),
});

export async function createUserHandler(req: Request, res: Response) {
  const { body } = await validateAsync(z.object({ body: createUserSchema }), req);
  const userId = "000000000000000000000000";
  const result = await userService.createUser(body, userId);
  return ResponseFormatter.success(res, "User created successfully", result, 201);
}

export async function updateUserHandler(req: Request, res: Response) {
  const { params, body } = await validateAsync(
    z.object({ params: idParamSchema, body: updateUserSchema }),
    req
  );
  const userId = "000000000000000000000000";
  // @ts-ignore
  const result = await userService.updateUser(params.id, body, userId);
  return ResponseFormatter.success(res, "User updated successfully", result);
}

export async function deactivateUserHandler(req: Request, res: Response) {
  const { params } = await validateAsync(z.object({ params: idParamSchema }), req);
  const userId = "000000000000000000000000";
  const result = await userService.deactivateUser(params.id, userId);
  return ResponseFormatter.success(res, "User deactivated successfully", result);
}

export async function resetPasswordHandler(req: Request, res: Response) {
  const { params, body } = await validateAsync(
    z.object({ params: idParamSchema, body: resetPasswordSchema }),
    req
  );
  const userId = "000000000000000000000000";
  const result = await userService.resetPassword(params.id, body.newPassword, userId);
  return ResponseFormatter.success(res, "Password reset successfully", result);
}

export async function listUsersHandler(req: Request, res: Response) {
  const activeOnly = req.query.active === "true";
  const result = await userService.listUsers(activeOnly);
  return ResponseFormatter.success(res, "Users list retrieved", result);
}

export async function getUserHandler(req: Request, res: Response) {
  const { params } = await validateAsync(z.object({ params: idParamSchema }), req);
  const result = await userService.getUserById(params.id);
  return ResponseFormatter.success(res, "User details retrieved", result);
}
