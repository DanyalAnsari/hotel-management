import { Request, Response } from "express";
import { validateAsync } from "@/shared/validations";
import {
  cancellationPolicySchema,
  updateCancellationPolicySchema,
} from "@/shared/validations/schemas/admin-crud.schema";
import * as policyService from "@/services/admin-cancellation-policies.service";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { z } from "zod";
import { Types } from "mongoose";

const idParamSchema = z.object({
  id: z.string().refine((val) => Types.ObjectId.isValid(val), "Invalid ID"),
});

export async function createPolicyHandler(req: Request, res: Response) {
  const { body } = await validateAsync(z.object({ body: cancellationPolicySchema }), req);
  const userId = "000000000000000000000000";
  // @ts-ignore
  const result = await policyService.createCancellationPolicy(body, userId);
  return ResponseFormatter.success(res, "Policy created successfully", result, 201);
}

export async function updatePolicyHandler(req: Request, res: Response) {
  const { params, body } = await validateAsync(
    z.object({ params: idParamSchema, body: updateCancellationPolicySchema }),
    req
  );
  const userId = "000000000000000000000000";
  // @ts-ignore
  const result = await policyService.updateCancellationPolicy(params.id, body, userId);
  return ResponseFormatter.success(res, "Policy updated successfully", result);
}

export async function deactivatePolicyHandler(req: Request, res: Response) {
  const { params } = await validateAsync(z.object({ params: idParamSchema }), req);
  const userId = "000000000000000000000000";
  const result = await policyService.deactivateCancellationPolicy(params.id, userId);
  return ResponseFormatter.success(res, "Policy deactivated successfully", result);
}

export async function listPoliciesHandler(req: Request, res: Response) {
  const activeOnly = req.query.active === "true";
  const result = await policyService.listCancellationPolicies(activeOnly);
  return ResponseFormatter.success(res, "Policies list retrieved", result);
}

export async function getPolicyHandler(req: Request, res: Response) {
  const { params } = await validateAsync(z.object({ params: idParamSchema }), req);
  const result = await policyService.getCancellationPolicyById(params.id);
  return ResponseFormatter.success(res, "Policy details retrieved", result);
}
