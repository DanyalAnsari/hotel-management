import { PackageModel, IPackage } from "@/models/banquet/packages.model";
import { Errors } from "@/shared/errors/AppError";

export async function createPackage(data: Partial<IPackage>, userId: string) {
  const existing = await PackageModel.findOne({ name: data.name });
  if (existing) throw Errors.conflict(`Package with name '${data.name}' already exists`);

  const pkg = await PackageModel.create({
    ...data,
    isActive: true,
    createdBy: userId,
    updatedBy: userId,
  });

  return pkg;
}

export async function updatePackage(id: string, data: Partial<IPackage>, userId: string) {
  const pkg = await PackageModel.findById(id);
  if (!pkg) throw Errors.notFound("Package not found");

  if (data.name && data.name !== pkg.name) {
    const existing = await PackageModel.findOne({ name: data.name });
    if (existing) throw Errors.conflict(`Package with name '${data.name}' already exists`);
  }

  Object.assign(pkg, data);
  pkg.updatedBy = userId as any;
  await pkg.save();

  return pkg;
}

export async function deactivatePackage(id: string, userId: string) {
  const pkg = await PackageModel.findById(id);
  if (!pkg) throw Errors.notFound("Package not found");

  pkg.isActive = false;
  pkg.updatedBy = userId as any;
  await pkg.save();

  return pkg;
}

export async function listPackages(activeOnly = false) {
  const query = activeOnly ? { isActive: true } : {};
  return PackageModel.find(query).sort({ pricePerPlate: 1 }).lean();
}

export async function getPackageById(id: string) {
  const pkg = await PackageModel.findById(id).lean();
  if (!pkg) throw Errors.notFound("Package not found");
  return pkg;
}
