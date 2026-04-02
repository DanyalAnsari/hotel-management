import {
  CancellationPolicyModel,
  ICancellationPolicy,
} from "@/models/banquet/cancelltaion-policies.model";
import { Errors } from "@/shared/errors/AppError";

export async function createCancellationPolicy(data: Partial<ICancellationPolicy>, userId: string) {
  const existing = await CancellationPolicyModel.findOne({ name: data.name });
  if (existing) throw Errors.conflict(`Policy with name '${data.name}' already exists`);

  const policy = await CancellationPolicyModel.create({
    ...data,
    isActive: true,
    createdBy: userId,
    updatedBy: userId,
  });

  return policy;
}

export async function updateCancellationPolicy(
  id: string,
  data: Partial<ICancellationPolicy>,
  userId: string
) {
  const policy = await CancellationPolicyModel.findById(id);
  if (!policy) throw Errors.notFound("Policy not found");

  if (data.name && data.name !== policy.name) {
    const existing = await CancellationPolicyModel.findOne({ name: data.name });
    if (existing) throw Errors.conflict(`Policy with name '${data.name}' already exists`);
  }

  Object.assign(policy, data);
  policy.updatedBy = userId as any;
  await policy.save();

  return policy;
}

export async function deactivateCancellationPolicy(id: string, userId: string) {
  const policy = await CancellationPolicyModel.findById(id);
  if (!policy) throw Errors.notFound("Policy not found");

  policy.isActive = false;
  policy.updatedBy = userId as any;
  await policy.save();

  return policy;
}

export async function listCancellationPolicies(activeOnly = false) {
  const query = activeOnly ? { isActive: true } : {};
  return CancellationPolicyModel.find(query).sort({ name: 1 }).lean();
}

export async function getCancellationPolicyById(id: string) {
  const policy = await CancellationPolicyModel.findById(id).lean();
  if (!policy) throw Errors.notFound("Policy not found");
  return policy;
}
