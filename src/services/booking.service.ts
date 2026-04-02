import { Types } from "mongoose";
import { BookingModel } from "@/models/bookings/bookings.model";
import { SlotHoldModel } from "@/models/banquet/slot-holds.model";
import { PricingRuleModel } from "@/models/banquet/pricing-rules.model";
import { HallModel } from "@/models/banquet/halls.model";
import { Errors } from "@/shared/errors/AppError";
import {
  IBookingAddOn,
  IBookingPackage,
} from "@/models/bookings/sub-models/booking-snapshots.model";
import { IBookingPricing } from "@/models/bookings/payment/booking-payment.model";
import { RestaurantSettingsModel } from "@/models/restaurant/restaurant-setting.model";

// ═══════════════════════════════════════════════════════════════════════════════
// Booking Number Generation
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Generates a unique booking number using atomic counter.
 * Format: BKT-2026-0042
 */
export async function generateBookingNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const counterId = `booking-${year}`;

  const counter = await BookingModel.collection.findOneAndUpdate(
    { _id: counterId } as any,
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" }
  );

  const seq = String(counter.value?.seq || 1).padStart(4, "0");
  return `BKT-${year}-${seq}`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Slot Availability Check
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Checks if a slot is available for booking.
 * Returns availability status and reason.
 */
export async function checkSlotAvailability(
  hallId: string,
  eventDate: Date,
  slotCode: string
): Promise<{ available: boolean; reason?: string; heldUntil?: Date }> {
  // Verify hall exists
  const hall = await HallModel.findOne({ _id: hallId, isActive: true });
  if (!hall) throw Errors.notFound("Hall not found or inactive");

  // Get conflicting slots
  const slotDef = hall.slotDefinitions.find((s) => s.code === slotCode);
  if (!slotDef) throw Errors.badRequest("Invalid slot code for this hall");

  const conflictingSlots = slotDef.conflictsWith || [slotCode];

  // Check for existing bookings
  const existingBooking = await BookingModel.findOne({
    hallId,
    eventDate,
    slotCode: { $in: conflictingSlots },
    status: { $in: ["CONFIRMED", "BLOCKED"] },
  });

  if (existingBooking) {
    return { available: false, reason: "BOOKED" };
  }

  // Check for active holds
  const activeHold = await SlotHoldModel.findOne({
    hallId,
    eventDate,
    slotCode: { $in: conflictingSlots },
    status: "HOLD",
    expiresAt: { $gt: new Date() },
  });

  if (activeHold) {
    return { available: false, reason: "HELD", heldUntil: activeHold.expiresAt };
  }

  return { available: true };
}

// ═══════════════════════════════════════════════════════════════════════════════
// Pricing Calculation
// ═══════════════════════════════════════════════════════════════════════════════

export interface IPricingInput {
  pkg: IBookingPackage;
  addOns: IBookingAddOn[];
  expectedGuests: number;
  hallId: Types.ObjectId | string;
  slotCode: string;
  eventDate: Date;
  extraMenuChargePerPlate: number;
}

export interface IPricingLineItem {
  type: string;
  label: string;
  unitPrice?: Types.Decimal128;
  quantity?: number;
  refId?: Types.ObjectId;
  amount: Types.Decimal128;
}

/**
 * Calculates complete pricing for a booking including taxes and rules.
 * Implements STEP 6 of booking flow.
 */
export async function calculateBookingPricing(input: IPricingInput): Promise<IBookingPricing> {
  const { pkg, addOns, expectedGuests, hallId, slotCode, eventDate, extraMenuChargePerPlate } =
    input;

  // ───────────────────────────────────────────────────────────────────────────
  // STEP 1 — Determine billable guest count
  // ───────────────────────────────────────────────────────────────────────────
  const minGuests = pkg.minGuests || 0;
  const guestCount = Math.max(expectedGuests, minGuests);

  // ───────────────────────────────────────────────────────────────────────────
  // STEP 2 — Calculate package base
  // ───────────────────────────────────────────────────────────────────────────
  let packageBase: number;
  const perPlatePrice = pkg.perPlatePrice ? Number(pkg.perPlatePrice.toString()) : 0;

  packageBase = perPlatePrice * guestCount;

  // ───────────────────────────────────────────────────────────────────────────
  // STEP 3 — Calculate add-ons total
  // ───────────────────────────────────────────────────────────────────────────
  let addOnsTotal = 0;
  for (const addOn of addOns) {
    const totalPrice = addOn.totalPrice ? Number(addOn.totalPrice.toString()) : 0;
    addOnsTotal += totalPrice;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // STEP 4 — Calculate extra menu charges
  // ───────────────────────────────────────────────────────────────────────────
  const extraMenuTotal = extraMenuChargePerPlate * guestCount;

  // ───────────────────────────────────────────────────────────────────────────
  // STEP 5 — Apply pricing rules
  // ───────────────────────────────────────────────────────────────────────────
  const hallIdObj = typeof hallId === "string" ? new Types.ObjectId(hallId) : hallId;

  const rules = await PricingRuleModel.find({
    isActive: true,
    $and: [
      {
        $or: [
          { hallIds: { $in: [hallIdObj] } },
          { hallIds: { $size: 0 } }, // Empty array = applies to all halls
        ],
      },
      {
        $or: [
          { slotCodes: { $in: [slotCode] } },
          { slotCodes: { $size: 0 } }, // Empty array = applies to all slots
        ],
      },
    ],
    "dateRange.start": { $lte: eventDate },
    "dateRange.end": { $gte: eventDate },
    daysOfWeek: eventDate.getDay(),
  }).lean();

  let surchargeTotal = 0;
  let discountTotal = 0;
  const appliedRules: IPricingLineItem[] = [];

  for (const rule of rules) {
    let target: number;

    // Determine which amount to apply the rule to
    switch (rule.appliesTo) {
      case "PER_PLATE_BASE":
        target = packageBase;
        break;
      case "TOTAL_BASE":
        target = packageBase + addOnsTotal + extraMenuTotal;
        break;
      case "ADD_ONS":
        target = addOnsTotal;
        break;
      default:
        target = packageBase;
    }

    let ruleAmount: number;

    // Calculate rule amount
    switch (rule.ruleType) {
      case "PERCENT_MARKUP":
        ruleAmount = target * ((rule.valuePercent || 0) / 100);
        break;
      case "FLAT_SURCHARGE":
        ruleAmount = Number(rule.valueAmount) || 0;
        break;
      case "FLAT_DISCOUNT":
        ruleAmount = Number(rule.valueAmount) || 0;
        break;
      default:
        ruleAmount = 0;
    }

    // Accumulate
    if (rule.ruleType === "FLAT_DISCOUNT") {
      discountTotal += ruleAmount;
    } else {
      surchargeTotal += ruleAmount;
    }

    // Add to line items
    appliedRules.push({
      type: "PRICING_RULE",
      label: rule.name,
      refId: rule._id,
      amount: new Types.Decimal128(
        String(rule.ruleType === "FLAT_DISCOUNT" ? -ruleAmount : ruleAmount)
      ),
    });
  }

  // ───────────────────────────────────────────────────────────────────────────
  // STEP 6 — Build line items
  // ───────────────────────────────────────────────────────────────────────────
  // ───────────────────────────────────────────────────────────────────────────
  // STEP 6 — Build line items (Skipped - unused in return type)
  // ───────────────────────────────────────────────────────────────────────────

  // ───────────────────────────────────────────────────────────────────────────
  // STEP 7 — Calculate totals
  // ───────────────────────────────────────────────────────────────────────────
  const baseAmount = packageBase + addOnsTotal + extraMenuTotal + surchargeTotal;
  const discountAmount = discountTotal;
  const taxableAmount = baseAmount - discountAmount;

  // ───────────────────────────────────────────────────────────────────────────
  // STEP 8 — Calculate GST
  // ───────────────────────────────────────────────────────────────────────────
  const settings = await RestaurantSettingsModel.findById("singleton");
  const gstRate = pkg.gstRate ?? settings?.gst?.defaultRate ?? 18;
  const cgstRate = gstRate / 2;
  const sgstRate = gstRate / 2;

  const cgstAmount = taxableAmount * (cgstRate / 100);
  const sgstAmount = taxableAmount * (sgstRate / 100);
  const igstAmount = 0; // Same-state assumption
  const totalGstAmount = cgstAmount + sgstAmount + igstAmount;

  // ───────────────────────────────────────────────────────────────────────────
  // STEP 9 — Grand total
  // ───────────────────────────────────────────────────────────────────────────
  const grandTotal = taxableAmount + totalGstAmount;
  const amountRounded = Math.round(grandTotal);

  // ───────────────────────────────────────────────────────────────────────────
  // STEP 10 — Return pricing object
  // ───────────────────────────────────────────────────────────────────────────
  return {
    currency: "INR",
    guestCountForBilling: guestCount,
    baseAmount: new Types.Decimal128(String(baseAmount)),
    discountAmount: new Types.Decimal128(String(discountAmount)),
    taxableAmount: new Types.Decimal128(String(taxableAmount)),
    gst: {
      rate: gstRate,
      cgstRate,
      sgstRate,
      cgstAmount: new Types.Decimal128(String(cgstAmount)),
      sgstAmount: new Types.Decimal128(String(sgstAmount)),
      igstAmount: new Types.Decimal128(String(igstAmount)),
      totalGstAmount: new Types.Decimal128(String(totalGstAmount)),
    },
    grandTotal: new Types.Decimal128(String(grandTotal)),
    amountRounded: new Types.Decimal128(String(amountRounded)),
  };
}
