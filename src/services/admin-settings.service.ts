import {
  RestaurantSettingsModel,
  IRestaurantSettings,
} from "@/models/restaurant/restaurant-setting.model";

const SINGLETON_ID = "singleton";

export async function getSettings() {
  let settings = await RestaurantSettingsModel.findById(SINGLETON_ID).lean();
  if (!settings) {
    // Return a default structure or create one?
    // Let's create a default one if it doesn't exist
    const newDocs = await RestaurantSettingsModel.create({
      _id: SINGLETON_ID,
      // Add any other default fields here if necessary
    });
    settings = newDocs.toObject();
  }
  return settings;
}

export async function updateSettings(data: Partial<IRestaurantSettings>, userId: string) {
  const settings = await RestaurantSettingsModel.findById(SINGLETON_ID);

  if (!settings) {
    // Should exist due to getSettings logic, but if not create it
    const newSettings = await RestaurantSettingsModel.create({
      _id: SINGLETON_ID,
      ...data,
      updatedBy: userId,
    });
    return newSettings;
  }

  Object.assign(settings, data);
  settings.updatedBy = userId as any;
  await settings.save();

  return settings;
}
