import { Request, Response } from "express";
import { validateAsync } from "@/shared/validations";
import { hallSchema, updateHallSchema } from "@/shared/validations/schemas/admin-crud.schema";
import * as hallService from "@/services/admin-halls.service";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { z } from "zod";
import { Types } from "mongoose";

const idParamSchema = z.object({
  id: z.string().refine((val) => Types.ObjectId.isValid(val), "Invalid ID"),
});

export async function createHallHandler(req: Request, res: Response) {
  const { body } = await validateAsync(z.object({ body: hallSchema }), req);
  const userId = "000000000000000000000000"; // Placeholder for auth user
  const result = await hallService.createHall(body, userId);
  return ResponseFormatter.success(res, "Hall created successfully", result, 201);
}

export async function updateHallHandler(req: Request, res: Response) {
  const { params, body } = await validateAsync(
    z.object({ params: idParamSchema, body: updateHallSchema }),
    req
  );
  const userId = "000000000000000000000000";
  const result = await hallService.updateHall(params.id, body, userId);
  return ResponseFormatter.success(res, "Hall updated successfully", result);
}

export async function deactivateHallHandler(req: Request, res: Response) {
  const { params } = await validateAsync(z.object({ params: idParamSchema }), req);
  const userId = "000000000000000000000000";
  const result = await hallService.deactivateHall(params.id, userId);
  return ResponseFormatter.success(res, "Hall deactivated successfully", result);
}

export async function listHallsHandler(req: Request, res: Response) {
  const activeOnly = req.query.active === "true";
  const result = await hallService.listHalls(activeOnly);
  return ResponseFormatter.success(res, "Halls list retrieved", result);
}

export async function getHallHandler(req: Request, res: Response) {
  const { params } = await validateAsync(z.object({ params: idParamSchema }), req);
  const result = await hallService.getHallById(params.id);
  return ResponseFormatter.success(res, "Hall details retrieved", result);
}
