import { Request, Response } from "express";
import { validateAsync } from "@/shared/validations";
import {
  menuItemSchema,
  updateMenuItemSchema,
} from "@/shared/validations/schemas/admin-crud.schema";
import * as menuItemService from "@/services/admin-menu-items.service";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { z } from "zod";
import { Types } from "mongoose";

const idParamSchema = z.object({
  id: z.string().refine((val) => Types.ObjectId.isValid(val), "Invalid ID"),
});

export async function createMenuItemHandler(req: Request, res: Response) {
  const { body } = await validateAsync(z.object({ body: menuItemSchema }), req);
  const userId = "000000000000000000000000";
  const result = await menuItemService.createMenuItem(body, userId);
  return ResponseFormatter.success(res, "Menu item created successfully", result, 201);
}

export async function updateMenuItemHandler(req: Request, res: Response) {
  const { params, body } = await validateAsync(
    z.object({ params: idParamSchema, body: updateMenuItemSchema }),
    req
  );
  const userId = "000000000000000000000000";
  const result = await menuItemService.updateMenuItem(params.id, body, userId);
  return ResponseFormatter.success(res, "Menu item updated successfully", result);
}

export async function deactivateMenuItemHandler(req: Request, res: Response) {
  const { params } = await validateAsync(z.object({ params: idParamSchema }), req);
  const userId = "000000000000000000000000";
  const result = await menuItemService.deactivateMenuItem(params.id, userId);
  return ResponseFormatter.success(res, "Menu item deactivated successfully", result);
}

export async function listMenuItemsHandler(req: Request, res: Response) {
  const activeOnly = req.query.active === "true";
  const category = req.query.category as string | undefined;
  const result = await menuItemService.listMenuItems(activeOnly, category);
  return ResponseFormatter.success(res, "Menu items list retrieved", result);
}

export async function getMenuItemHandler(req: Request, res: Response) {
  const { params } = await validateAsync(z.object({ params: idParamSchema }), req);
  const result = await menuItemService.getMenuItemById(params.id);
  return ResponseFormatter.success(res, "Menu item details retrieved", result);
}
