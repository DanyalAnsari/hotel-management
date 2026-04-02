import { Request, Response } from "express";
import { validateAsync } from "@/shared/validations";
import { addOnSchema, updateAddOnSchema } from "@/shared/validations/schemas/admin-crud.schema";
import * as addOnService from "@/services/admin-add-ons.service";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { z } from "zod";
import { Types } from "mongoose";

const idParamSchema = z.object({
  id: z.string().refine((val) => Types.ObjectId.isValid(val), "Invalid ID"),
});

export async function createAddOnHandler(req: Request, res: Response) {
  const { body } = await validateAsync(z.object({ body: addOnSchema }), req);
  const userId = "000000000000000000000000";

  const payload = {
    ...body,
    defaultUnitPrice: new Types.Decimal128(body.defaultUnitPrice.toString()),
  };

  const result = await addOnService.createAddOn(payload, userId);
  return ResponseFormatter.success(res, "Add-on created successfully", result, 201);
}

export async function updateAddOnHandler(req: Request, res: Response) {
  const { params, body } = await validateAsync(
    z.object({ params: idParamSchema, body: updateAddOnSchema }),
    req
  );
  const userId = "000000000000000000000000";

  const payload: any = { ...body };
  if (body.defaultUnitPrice !== undefined) {
    payload.defaultUnitPrice = new Types.Decimal128(body.defaultUnitPrice.toString());
  }

  const result = await addOnService.updateAddOn(params.id, payload, userId);
  return ResponseFormatter.success(res, "Add-on updated successfully", result);
}

export async function deactivateAddOnHandler(req: Request, res: Response) {
  const { params } = await validateAsync(z.object({ params: idParamSchema }), req);
  const userId = "000000000000000000000000";
  const result = await addOnService.deactivateAddOn(params.id, userId);
  return ResponseFormatter.success(res, "Add-on deactivated successfully", result);
}

export async function listAddOnsHandler(req: Request, res: Response) {
  const activeOnly = req.query.active === "true";
  const result = await addOnService.listAddOns(activeOnly);
  return ResponseFormatter.success(res, "Add-ons list retrieved", result);
}

export async function getAddOnHandler(req: Request, res: Response) {
  const { params } = await validateAsync(z.object({ params: idParamSchema }), req);
  const result = await addOnService.getAddOnById(params.id);
  return ResponseFormatter.success(res, "Add-on details retrieved", result);
}
