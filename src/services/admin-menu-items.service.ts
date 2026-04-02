import { MenuItemModel, IMenuItem } from "@/models/food-menu/menu-item.model";
import { Errors } from "@/shared/errors/AppError";

export async function createMenuItem(data: Partial<IMenuItem>, userId: string) {
  const existing = await MenuItemModel.findOne({ name: data.name });
  if (existing) throw Errors.conflict(`Menu item with name '${data.name}' already exists`);

  const item = await MenuItemModel.create({
    ...data,
    isActive: true,
    createdBy: userId,
    updatedBy: userId,
  });

  return item;
}

export async function updateMenuItem(id: string, data: Partial<IMenuItem>, userId: string) {
  const item = await MenuItemModel.findById(id);
  if (!item) throw Errors.notFound("Menu item not found");

  if (data.name && data.name !== item.name) {
    const existing = await MenuItemModel.findOne({ name: data.name });
    if (existing) throw Errors.conflict(`Menu item with name '${data.name}' already exists`);
  }

  Object.assign(item, data);
  item.updatedBy = userId as any;
  await item.save();

  return item;
}

export async function deactivateMenuItem(id: string, userId: string) {
  const item = await MenuItemModel.findById(id);
  if (!item) throw Errors.notFound("Menu item not found");

  item.isActive = false;
  item.updatedBy = userId as any;
  await item.save();

  return item;
}

export async function listMenuItems(activeOnly = false, category?: string) {
  const query: any = activeOnly ? { isActive: true } : {};
  if (category) query.category = category;

  return MenuItemModel.find(query).sort({ category: 1, name: 1 }).lean();
}

export async function getMenuItemById(id: string) {
  const item = await MenuItemModel.findById(id).lean();
  if (!item) throw Errors.notFound("Menu item not found");
  return item;
}
