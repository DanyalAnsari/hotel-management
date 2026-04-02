import { HallModel, IHall } from "@/models/banquet/halls.model";
import { Errors } from "@/shared/errors/AppError";

export async function createHall(data: Partial<IHall>, userId: string) {
  const existing = await HallModel.findOne({ name: data.name });
  if (existing) throw Errors.conflict(`Hall with name '${data.name}' already exists`);

  const hall = await HallModel.create({
    ...data,
    isActive: true,
    createdBy: userId,
    updatedBy: userId,
  });

  return hall;
}

export async function updateHall(id: string, data: Partial<IHall>, userId: string) {
  const hall = await HallModel.findById(id);
  if (!hall) throw Errors.notFound("Hall not found");

  if (data.name && data.name !== hall.name) {
    const existing = await HallModel.findOne({ name: data.name });
    if (existing) throw Errors.conflict(`Hall with name '${data.name}' already exists`);
  }

  Object.assign(hall, data);
  hall.updatedBy = userId as any;
  await hall.save();

  return hall;
}

export async function deactivateHall(id: string, userId: string) {
  const hall = await HallModel.findById(id);
  if (!hall) throw Errors.notFound("Hall not found");

  hall.isActive = false;
  hall.updatedBy = userId as any;
  await hall.save();

  return hall;
}

export async function listHalls(activeOnly = false) {
  const query = activeOnly ? { isActive: true } : {};
  return HallModel.find(query).sort({ name: 1 }).lean();
}

export async function getHallById(id: string) {
  const hall = await HallModel.findById(id).lean();
  if (!hall) throw Errors.notFound("Hall not found");
  return hall;
}
