import { Request, Response } from "express";
import { validateAsync } from "@/shared/validations";
import { packageSchema, updatePackageSchema } from "@/shared/validations/schemas/admin-crud.schema";
import * as packageService from "@/services/admin-packages.service";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { z } from "zod";
import { Types } from "mongoose";

const idParamSchema = z.object({
  id: z.string().refine((val) => Types.ObjectId.isValid(val), "Invalid ID"),
});

export async function createPackageHandler(req: Request, res: Response) {
  const { body } = await validateAsync(z.object({ body: packageSchema }), req);
  const userId = "000000000000000000000000";
  // @ts-ignore - Ignoring type mismatch for ObjectId[] vs string[] in menuRules
  const result = await packageService.createPackage(body, userId);
  return ResponseFormatter.success(res, "Package created successfully", result, 201);
}

export async function updatePackageHandler(req: Request, res: Response) {
  const { params, body } = await validateAsync(
    z.object({ params: idParamSchema, body: updatePackageSchema }),
    req
  );
  const userId = "000000000000000000000000";
  // @ts-ignore - Ignoring type mismatch for ObjectId[] vs string[]
  const result = await packageService.updatePackage(params.id, body, userId);
  return ResponseFormatter.success(res, "Package updated successfully", result);
}

export async function deactivatePackageHandler(req: Request, res: Response) {
  const { params } = await validateAsync(z.object({ params: idParamSchema }), req);
  const userId = "000000000000000000000000";
  const result = await packageService.deactivatePackage(params.id, userId);
  return ResponseFormatter.success(res, "Package deactivated successfully", result);
}

export async function listPackagesHandler(req: Request, res: Response) {
  const activeOnly = req.query.active === "true";
  const result = await packageService.listPackages(activeOnly);
  return ResponseFormatter.success(res, "Packages list retrieved", result);
}

export async function getPackageHandler(req: Request, res: Response) {
  const { params } = await validateAsync(z.object({ params: idParamSchema }), req);
  const result = await packageService.getPackageById(params.id);
  return ResponseFormatter.success(res, "Package details retrieved", result);
}
