import { Request, Response } from "express";
import { validateAsync } from "@/shared/validations";
import { updateRestaurantSettingsSchema } from "@/shared/validations/schemas/admin-crud.schema";
import * as settingsService from "@/services/admin-settings.service";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { z } from "zod";

export async function getSettingsHandler(_req: Request, res: Response) {
  const result = await settingsService.getSettings();
  return ResponseFormatter.success(res, "Settings retrieved successfully", result);
}

export async function updateSettingsHandler(req: Request, res: Response) {
  const { body } = await validateAsync(z.object({ body: updateRestaurantSettingsSchema }), req);
  const userId = "000000000000000000000000"; // Placeholder
  const result = await settingsService.updateSettings(body, userId);
  return ResponseFormatter.success(res, "Settings updated successfully", result);
}
