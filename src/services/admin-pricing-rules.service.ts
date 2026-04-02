import { PricingRuleModel, IPricingRule } from "@/models/banquet/pricing-rules.model";
import { Errors } from "@/shared/errors/AppError";

export async function createPricingRule(data: Partial<IPricingRule>, userId: string) {
  const existing = await PricingRuleModel.findOne({ name: data.name });
  if (existing) throw Errors.conflict(`Pricing rule with name '${data.name}' already exists`);

  const rule = await PricingRuleModel.create({
    ...data,
    isActive: true,
    createdBy: userId,
    updatedBy: userId,
  });

  return rule;
}

export async function updatePricingRule(id: string, data: Partial<IPricingRule>, userId: string) {
  const rule = await PricingRuleModel.findById(id);
  if (!rule) throw Errors.notFound("Pricing rule not found");

  if (data.name && data.name !== rule.name) {
    const existing = await PricingRuleModel.findOne({ name: data.name });
    if (existing) throw Errors.conflict(`Pricing rule with name '${data.name}' already exists`);
  }

  // Handle Decimal128 update if present in input (handled in controller usually, but good to be safe)
  // Mongoose handles simple assignment if type matches, but we need to receive Decimal128 from controller.

  Object.assign(rule, data);
  rule.updatedBy = userId as any;
  await rule.save();

  return rule;
}

export async function deactivatePricingRule(id: string, userId: string) {
  const rule = await PricingRuleModel.findById(id);
  if (!rule) throw Errors.notFound("Pricing rule not found");

  rule.isActive = false;
  rule.updatedBy = userId as any;
  await rule.save();

  return rule;
}

export async function listPricingRules(activeOnly = false) {
  const query = activeOnly ? { isActive: true } : {};
  return PricingRuleModel.find(query).sort({ name: 1 }).lean();
}

export async function getPricingRuleById(id: string) {
  const rule = await PricingRuleModel.findById(id).lean();
  if (!rule) throw Errors.notFound("Pricing rule not found");
  return rule;
}
