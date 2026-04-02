import { Types } from "mongoose";
import { BookingModel } from "@/models/bookings/bookings.model";
import { PackageModel, IMenuRules } from "@/models/banquet/packages.model";
import { MenuItemModel, IMenuItem } from "@/models/food-menu/menu-item.model";
import { RestaurantSettingsModel } from "@/models/restaurant/restaurant-setting.model";
import { calculateBookingPricing } from "@/services/booking.service";
import { Errors } from "@/shared/errors/AppError";
import { IBookingMenuItem, IMenuSelectionSummary } from "@/models/bookings/menu/booking-menu.model";

// ═══════════════════════════════════════════════════════════════════════════════
// G1 — Get Available Menu Items for a Booking
// ═══════════════════════════════════════════════════════════════════════════════

interface ICourseTypeGroup {
  courseType: string;
  includedCount: number;
  extraChargePerPlate: number;
  items: IMenuItem[];
}

interface IAvailableMenuResult {
  packageName: string | undefined;
  menuRules: {
    vegOnly: boolean | undefined;
    allowExtraItemsAtExtraCost: boolean | undefined;
  };
  courseTypes: ICourseTypeGroup[];
  currentSelection: IBookingMenuItem[];
}

export async function getAvailableMenuItems(
  bookingId: string,
  courseType?: string
): Promise<IAvailableMenuResult> {
  const booking = await BookingModel.findById(bookingId).lean();
  if (!booking) throw Errors.notFound("Booking not found");

  if (["CANCELLED", "COMPLETED"].includes(booking.status)) {
    throw Errors.badRequest("Cannot modify menu for this booking");
  }
  if (booking.menuSelection?.status === "LOCKED") {
    throw Errors.badRequest("Menu is locked");
  }

  // Get the original package for menuRules (snapshot doesn't include menuRules)
  const pkg = await PackageModel.findById(booking.package?.packageId);
  const menuRules: IMenuRules = pkg?.menuRules ?? {};

  // Build query filters
  const filter: any = { isActive: true };

  if (menuRules.vegOnly === true) {
    filter.vegType = "VEG";
  }

  if (menuRules.allowedItemIds && menuRules.allowedItemIds.length > 0) {
    filter._id = { $in: menuRules.allowedItemIds };
  }

  if (menuRules.disallowedItemIds && menuRules.disallowedItemIds.length > 0) {
    if (filter._id) {
      filter._id.$nin = menuRules.disallowedItemIds;
    } else {
      filter._id = { $nin: menuRules.disallowedItemIds };
    }
  }

  if (courseType) {
    filter.courseType = courseType;
  }

  // Fetch items
  const items = await MenuItemModel.find(filter).sort({ courseType: 1, name: 1 }).lean();

  // Group by courseType and enrich with package context
  const grouped: Record<string, IMenuItem[]> = {};
  for (const item of items) {
    const ct = item.courseType || "OTHER";
    if (!grouped[ct]) grouped[ct] = [];
    grouped[ct].push(item);
  }

  const includedCounts = (menuRules.includedCounts as Record<string, number>) ?? {};
  const extraCharges = menuRules.extraItemChargePerPlate ?? {};

  const courseTypes: ICourseTypeGroup[] = Object.entries(grouped).map(([ct, ctItems]) => ({
    courseType: ct,
    includedCount: includedCounts[ct] ?? 0,
    extraChargePerPlate: extraCharges[ct] ? Number(extraCharges[ct].toString()) : 0,
    items: ctItems,
  }));

  return {
    packageName: booking.package?.name,
    menuRules: {
      vegOnly: menuRules.vegOnly,
      allowExtraItemsAtExtraCost: menuRules.allowExtraItemsAtExtraCost,
    },
    courseTypes,
    currentSelection: booking.menuSelection?.items ?? [],
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// G2 — Save Menu Selection (Draft / Finalize)
// ═══════════════════════════════════════════════════════════════════════════════

interface ISaveMenuInput {
  bookingId: string;
  items: Array<{ itemId: string }>;
  notes?: string;
  finalize: boolean;
  userId: string;
}

export async function saveMenuSelection(input: ISaveMenuInput) {
  const { bookingId, items, notes, finalize, userId } = input;

  // STEP 1 — Validate Booking State
  const booking = await BookingModel.findById(bookingId).lean();
  if (!booking) throw Errors.notFound("Booking not found");

  if (["CANCELLED", "COMPLETED"].includes(booking.status)) {
    throw Errors.badRequest("Cannot modify menu for this booking");
  }
  if (booking.menuSelection?.status === "LOCKED") {
    throw Errors.badRequest("Menu is locked and cannot be modified");
  }

  // STEP 2 — Validate Lock Deadline
  const settings = await RestaurantSettingsModel.findById("singleton");
  const lockDays = settings?.bookingSettings?.menuLockDaysBeforeEvent ?? 7;
  const lockDeadline = new Date(booking.eventDate);
  lockDeadline.setDate(lockDeadline.getDate() - lockDays);

  if (new Date() > lockDeadline) {
    throw Errors.badRequest("Menu lock deadline has passed. Contact admin to make changes.");
  }

  // STEP 3 — Validate Items
  const pkg = await PackageModel.findById(booking.package?.packageId);
  const menuRules: IMenuRules = pkg?.menuRules ?? {};

  const itemIds = items.map((i) => i.itemId);
  const menuItems = await MenuItemModel.find({
    _id: { $in: itemIds },
    isActive: true,
  }).lean();

  // Check all items exist
  if (menuItems.length !== itemIds.length) {
    const foundIds = menuItems.map((m) => m._id.toString());
    const missing = itemIds.filter((id) => !foundIds.includes(id));
    throw Errors.badRequest(`Menu items not found or inactive: ${missing.join(", ")}`);
  }

  // Check veg-only rule
  if (menuRules.vegOnly) {
    const nonVeg = menuItems.filter((m) => m.vegType !== "VEG");
    if (nonVeg.length > 0) {
      throw Errors.badRequest(
        `Package is veg-only. Non-veg items: ${nonVeg.map((m) => m.name).join(", ")}`
      );
    }
  }

  // Check allowed/disallowed lists
  if (menuRules.allowedItemIds && menuRules.allowedItemIds.length > 0) {
    const allowedSet = new Set(menuRules.allowedItemIds.map((id) => id.toString()));
    const notAllowed = menuItems.filter((m) => !allowedSet.has(m._id.toString()));
    if (notAllowed.length > 0) {
      throw Errors.badRequest(
        `Items not allowed in this package: ${notAllowed.map((m) => m.name).join(", ")}`
      );
    }
  }

  if (menuRules.disallowedItemIds && menuRules.disallowedItemIds.length > 0) {
    const disallowedSet = new Set(menuRules.disallowedItemIds.map((id) => id.toString()));
    const blocked = menuItems.filter((m) => disallowedSet.has(m._id.toString()));
    if (blocked.length > 0) {
      throw Errors.badRequest(`Items not permitted: ${blocked.map((m) => m.name).join(", ")}`);
    }
  }

  // STEP 4 — Categorize Items (Included vs Extra)
  const grouped: Record<string, typeof menuItems> = {};
  for (const item of menuItems) {
    const ct = item.courseType || "OTHER";
    if (!grouped[ct]) grouped[ct] = [];
    grouped[ct].push(item);
  }

  const includedCounts = (menuRules.includedCounts as Record<string, number>) ?? {};
  const extraCharges = menuRules.extraItemChargePerPlate ?? {};
  const allowExtras = menuRules.allowExtraItemsAtExtraCost ?? false;

  const enrichedItems: IBookingMenuItem[] = [];
  const summaryIncluded: Record<string, number> = {};
  const summaryExtra: Record<string, number> = {};
  let totalExtraChargePerPlate = 0;

  for (const [ct, courseItems] of Object.entries(grouped)) {
    const limit = includedCounts[ct] ?? 0;
    const extraCharge = extraCharges[ct] ? Number(extraCharges[ct].toString()) : 0;

    if (courseItems.length > limit && !allowExtras) {
      throw Errors.badRequest(`Cannot add extra ${ct} items. Package allows only ${limit}.`);
    }

    let includedSoFar = 0;
    let extraSoFar = 0;

    for (const item of courseItems) {
      const isExtra = includedSoFar >= limit;

      if (isExtra && !allowExtras) {
        throw Errors.badRequest("Extra items not allowed for this package");
      }

      enrichedItems.push({
        itemId: item._id,
        code: item.code,
        name: item.name,
        courseType: item.courseType,
        vegType: item.vegType,
        includedInPackage: !isExtra,
        isExtraItem: isExtra,
        extraChargePerPlate: isExtra
          ? new Types.Decimal128(String(extraCharge))
          : new Types.Decimal128("0"),
      });

      if (isExtra) {
        extraSoFar++;
        totalExtraChargePerPlate += extraCharge;
      } else {
        includedSoFar++;
      }
    }

    summaryIncluded[ct] = includedSoFar;
    summaryExtra[ct] = extraSoFar;
  }

  // STEP 5 — Build Summary
  const guestCount = booking.pricing?.guestCountForBilling ?? booking.expectedGuests ?? 0;
  const extraChargeTotalForGuestCount = totalExtraChargePerPlate * guestCount;

  const summary: IMenuSelectionSummary = {
    includedCounts: summaryIncluded,
    extraCounts: summaryExtra,
    extraChargeTotalPerPlate: new Types.Decimal128(String(totalExtraChargePerPlate)),
    extraChargeTotalForGuestCount: new Types.Decimal128(String(extraChargeTotalForGuestCount)),
  };

  // STEP 6 — Determine Menu Status
  let menuStatus: string;
  if (finalize) {
    for (const [ct, count] of Object.entries(includedCounts)) {
      if (count > 0 && (!summaryIncluded[ct] || summaryIncluded[ct] === 0)) {
        throw Errors.badRequest(`Please select at least one ${ct} item before finalizing`);
      }
    }
    menuStatus = "FINALIZED";
  } else {
    menuStatus = "DRAFT";
  }

  // STEP 7 — Re-calculate Pricing
  const updatedPricing = await calculateBookingPricing({
    pkg: booking.package!,
    addOns: booking.addOns ?? [],
    expectedGuests: booking.expectedGuests ?? 0,
    hallId: booking.hallId,
    slotCode: booking.slotCode,
    eventDate: booking.eventDate,
    extraMenuChargePerPlate: totalExtraChargePerPlate,
  });

  const previousGrandTotal = booking.pricing?.grandTotal
    ? Number(booking.pricing.grandTotal.toString())
    : 0;
  const newGrandTotal = Number(updatedPricing.grandTotal?.toString());
  const totalPaid = booking.paymentSummary?.totalPaid
    ? Number(booking.paymentSummary.totalPaid.toString())
    : 0;
  const totalRefunded = booking.paymentSummary?.totalRefunded
    ? Number(booking.paymentSummary.totalRefunded.toString())
    : 0;
  const newBalanceDue = newGrandTotal - totalPaid + totalRefunded;

  // STEP 8 — Save Everything
  const now = new Date();
  await BookingModel.updateOne(
    { _id: bookingId },
    {
      $set: {
        "menuSelection.status": menuStatus,
        "menuSelection.items": enrichedItems,
        "menuSelection.summary": summary,
        "menuSelection.notes": notes ?? booking.menuSelection?.notes ?? null,
        "menuSelection.lockedAt": null,
        pricing: updatedPricing,
        "paymentSummary.balanceDue": new Types.Decimal128(String(newBalanceDue)),
        updatedAt: now,
        updatedBy: new Types.ObjectId(userId),
      },
    }
  );

  // STEP 9 — Return updated menu selection + pricing impact
  return {
    menuSelection: {
      status: menuStatus,
      items: enrichedItems,
      summary,
      notes: notes ?? booking.menuSelection?.notes ?? null,
    },
    pricingImpact: {
      previousGrandTotal,
      newGrandTotal,
      difference: newGrandTotal - previousGrandTotal,
      newBalanceDue,
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// G3 — Lock Menu
// ═══════════════════════════════════════════════════════════════════════════════

export async function lockMenu(bookingId: string, userId: string) {
  const booking = await BookingModel.findById(bookingId).lean();
  if (!booking) throw Errors.notFound("Booking not found");

  if (booking.status !== "CONFIRMED") {
    throw Errors.badRequest("Can only lock menu for confirmed bookings");
  }
  if (booking.menuSelection?.status === "LOCKED") {
    throw Errors.badRequest("Menu is already locked");
  }
  if (booking.menuSelection?.status !== "FINALIZED") {
    throw Errors.badRequest("Please finalize menu before locking");
  }
  if (!booking.menuSelection?.items || booking.menuSelection.items.length === 0) {
    throw Errors.badRequest("Cannot lock an empty menu");
  }

  const now = new Date();
  await BookingModel.updateOne(
    { _id: bookingId },
    {
      $set: {
        "menuSelection.status": "LOCKED",
        "menuSelection.lockedAt": now,
        updatedAt: now,
        updatedBy: new Types.ObjectId(userId),
      },
    }
  );

  return { message: "Menu locked successfully", lockedAt: now };
}

// ═══════════════════════════════════════════════════════════════════════════════
// G4 — Unlock Menu (Admin Only)
// ═══════════════════════════════════════════════════════════════════════════════

export async function unlockMenu(bookingId: string, reason: string, userId: string) {
  const booking = await BookingModel.findById(bookingId).lean();
  if (!booking) throw Errors.notFound("Booking not found");

  if (booking.menuSelection?.status !== "LOCKED") {
    throw Errors.badRequest("Menu is not locked");
  }
  if (booking.status !== "CONFIRMED") {
    throw Errors.badRequest("Can only unlock menu for confirmed bookings");
  }

  const now = new Date();
  await BookingModel.updateOne(
    { _id: bookingId },
    {
      $set: {
        "menuSelection.status": "FINALIZED",
        "menuSelection.lockedAt": null,
        updatedAt: now,
        updatedBy: new Types.ObjectId(userId),
      },
      $push: {
        statusHistory: {
          from: "MENU_LOCKED",
          to: "MENU_UNLOCKED",
          changedAt: now,
          changedBy: new Types.ObjectId(userId),
          note: `Menu unlocked by admin. Reason: ${reason}`,
        },
      },
    }
  );

  return { message: "Menu unlocked successfully", status: "FINALIZED" };
}
