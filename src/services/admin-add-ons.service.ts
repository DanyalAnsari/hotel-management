import { AddOnModel, IAddOn } from "@/models/banquet/add-ons.model";
import { Errors } from "@/shared/errors/AppError";

export async function createAddOn(data: Partial<IAddOn>, userId: string) {
  const existing = await AddOnModel.findOne({ name: data.name });
  if (existing) throw Errors.conflict(`Add-on with name '${data.name}' already exists`);

  const addOn = await AddOnModel.create({
    ...data,
    isActive: true,
    createdBy: userId,
    updatedBy: userId,
  });

  return addOn;
}

export async function updateAddOn(id: string, data: Partial<IAddOn>, userId: string) {
  const addOn = await AddOnModel.findById(id);
  if (!addOn) throw Errors.notFound("Add-on not found");

  if (data.name && data.name !== addOn.name) {
    const existing = await AddOnModel.findOne({ name: data.name });
    if (existing) throw Errors.conflict(`Add-on with name '${data.name}' already exists`);
  }

  Object.assign(addOn, data);
  addOn.updatedBy = userId as any;
  await addOn.save();

  return addOn;
}

export async function deactivateAddOn(id: string, userId: string) {
  const addOn = await AddOnModel.findById(id);
  if (!addOn) throw Errors.notFound("Add-on not found");

  addOn.isActive = false;
  addOn.updatedBy = userId as any;
  await addOn.save();

  return addOn;
}

export async function listAddOns(activeOnly = false) {
  const query = activeOnly ? { isActive: true } : {};
  return AddOnModel.find(query).sort({ name: 1 }).lean();
}

export async function getAddOnById(id: string) {
  const addOn = await AddOnModel.findById(id).lean();
  if (!addOn) throw Errors.notFound("Add-on not found");
  return addOn;
}
