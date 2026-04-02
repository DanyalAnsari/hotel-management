import { Request, Response } from "express";
import { validateAsync } from "@/shared/validations";
import {
  pricingRuleSchema,
  updatePricingRuleSchema,
} from "@/shared/validations/schemas/admin-crud.schema";
import * as pricingRuleService from "@/services/admin-pricing-rules.service";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { z } from "zod";
import { Types } from "mongoose";

const idParamSchema = z.object({
  id: z.string().refine((val) => Types.ObjectId.isValid(val), "Invalid ID"),
});

function convertToDecimal128(data: any) {
  const payload = { ...data };
  if (data.valueAmount !== undefined && data.valueAmount !== null) {
    payload.valueAmount = new Types.Decimal128(data.valueAmount.toString());
  }
  return payload;
}

export async function createPricingRuleHandler(req: Request, res: Response) {
  const { body } = await validateAsync(z.object({ body: pricingRuleSchema }), req);
  const userId = "000000000000000000000000";

  const payload = convertToDecimal128(body);

  // @ts-ignore - Ignoring misc type issues with sub-documents
  const result = await pricingRuleService.createPricingRule(payload, userId);
  return ResponseFormatter.success(res, "Pricing rule created successfully", result, 201);
}

export async function updatePricingRuleHandler(req: Request, res: Response) {
  const { params, body } = await validateAsync(
    z.object({ params: idParamSchema, body: updatePricingRuleSchema }),
    req
  );
  const userId = "000000000000000000000000";

  const payload = convertToDecimal128(body);

  // @ts-ignore
  const result = await pricingRuleService.updatePricingRule(params.id, payload, userId);
  return ResponseFormatter.success(res, "Pricing rule updated successfully", result);
}

export async function deactivatePricingRuleHandler(req: Request, res: Response) {
  const { params } = await validateAsync(z.object({ params: idParamSchema }), req);
  const userId = "000000000000000000000000";
  const result = await pricingRuleService.deactivatePricingRule(params.id, userId);
  return ResponseFormatter.success(res, "Pricing rule deactivated successfully", result);
}

export async function listPricingRulesHandler(req: Request, res: Response) {
  const activeOnly = req.query.active === "true";
  const result = await pricingRuleService.listPricingRules(activeOnly);
  return ResponseFormatter.success(res, "Pricing rules list retrieved", result);
}

export async function getPricingRuleHandler(req: Request, res: Response) {
  const { params } = await validateAsync(z.object({ params: idParamSchema }), req);
  const result = await pricingRuleService.getPricingRuleById(params.id);
  return ResponseFormatter.success(res, "Pricing rule details retrieved", result);
}
