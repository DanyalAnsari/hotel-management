import { SlotHoldModel } from "@/models/banquet/slot-holds.model";
import { CustomerModel } from "@/models/users/customer.model";
import { EnquiryModel } from "@/models/enquiry/enquiries.model";
import { checkSlotAvailability } from "@/services/slot.service";
import { Errors } from "@/shared/errors/AppError";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { validateAsync } from "@/shared/validations";
import { createSlotHoldSchema } from "@/shared/validations/schemas/slot-holds.schema";
import { Request, Response } from "express";
import { validateHallAndSlot } from "@/shared/utils/validation.utils";
import { extractUserId } from "@/shared/utils/auth.utils";
import { RestaurantSettingsModel } from "@/models/restaurant/restaurant-setting.model";

/**
 * POST /api/slot-holds
 *
 * Creates a slot hold for a customer.
 *
 * FLOW:
 * STEP 1 — Validate inputs (hall, slot, date, customer, enquiry)
 * STEP 2 — Strict availability check (must not be booked/held)
 * STEP 3 — Get hold duration from restaurant settings
 * STEP 4 — Create slot hold with expiration
 * STEP 5 — Update enquiry status if enquiryId provided
 * STEP 6 — Return hold + expiresAt
 */
export const createSlotHold = async (req: Request, res: Response) => {
  const {
    body: { hallId, eventDate, slotCode, customerId, enquiryId },
  } = await validateAsync(createSlotHoldSchema, req);

  // 1a. Hall exists + active + slot is valid
  await validateHallAndSlot(hallId, slotCode);

  // 1b. Customer exists
  const customer = await CustomerModel.findById(customerId);
  if (!customer) throw Errors.notFound("Customer not found");

  // 1c. If enquiryId provided → enquiry exists, status IN [OPEN, FOLLOW_UP]
  if (enquiryId) {
    const enquiry = await EnquiryModel.findById(enquiryId);
    if (!enquiry) throw Errors.notFound("Enquiry not found");

    if (enquiry.status !== "OPEN" && enquiry.status !== "FOLLOW_UP") {
      throw Errors.badRequest(
        `Cannot create hold for enquiry in ${enquiry.status} status. Only OPEN or FOLLOW_UP allowed.`
      );
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 2 — Strict availability check
  // ─────────────────────────────────────────────────────────────────────────

  const availability = await checkSlotAvailability(hallId, eventDate, slotCode);

  if (!availability.available) {
    throw Errors.conflict(
      `Slot unavailable: ${availability.reason === "BOOKED" ? "slot is booked" : "slot is held by another customer"}`
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 3 — Get hold duration from settings
  // ─────────────────────────────────────────────────────────────────────────

  const settings = await RestaurantSettingsModel.findById("singleton");
  const holdMinutes = settings?.bookingSettings?.holdDurationMinutes ?? 15;

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 4 — Create slot hold
  // ─────────────────────────────────────────────────────────────────────────

  const userId = extractUserId(req);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + holdMinutes * 60000);

  let slotHold;
  try {
    slotHold = await SlotHoldModel.create({
      hallId,
      eventDate,
      slotCode,
      customerId,
      status: "HOLD",
      createdAt: now,
      expiresAt,
      createdBy: userId,
    });
  } catch (error: any) {
    // Catch duplicate key error from unique partial index
    if (error.code === 11000 && error.keyPattern?.hallId) {
      throw Errors.conflict("Slot was just held by someone else");
    }
    throw error;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 5 — Update enquiry status if enquiryId provided
  // ─────────────────────────────────────────────────────────────────────────

  if (enquiryId) {
    const enquiry = await EnquiryModel.findById(enquiryId);
    if (enquiry && enquiry.status === "OPEN") {
      enquiry.status = "FOLLOW_UP";
      enquiry.updatedBy = userId;
      await enquiry.save();
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 6 — Return hold + expiresAt
  // ─────────────────────────────────────────────────────────────────────────

  return ResponseFormatter.success(
    res,
    "Slot hold created successfully",
    {
      holdId: slotHold._id,
      expiresAt: slotHold.expiresAt,
      holdMinutes,
      hold: slotHold,
    },
    201
  );
};
