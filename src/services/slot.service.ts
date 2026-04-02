import { Types } from "mongoose";
import { HallModel } from "@/models/banquet/halls.model";
import { SlotHoldModel } from "@/models/banquet/slot-holds.model";
import { BookingModel } from "@/models/bookings/bookings.model";
import { Errors } from "@/shared/errors/AppError";
import { getConflictingSlots } from "@/shared/utils/enquiry.utils";

// ═══════════════════════════════════════════════════════════════════════════════
// Availability Check Result
// ═══════════════════════════════════════════════════════════════════════════════

export interface IAvailabilityResult {
  available: boolean;
  reason?: "BOOKED" | "HELD" | null;
  heldUntil?: Date;
  bookedBy?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Slot Availability Check — Unified Function
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Checks if a slot is available for booking.
 * Consolidates availability logic across the application.
 *
 * Errors:
 * - 404: Hall not found or inactive
 * - 400: Invalid slot code for this hall
 *
 * Returns:
 * - { available: true } if slot is free
 * - { available: false, reason: "BOOKED", bookedBy: "BKT-2026-0001" }
 * - { available: false, reason: "HELD", heldUntil: Date }
 */
export async function checkSlotAvailability(
  hallId: string | Types.ObjectId,
  eventDate: Date,
  slotCode: string
): Promise<IAvailabilityResult> {
  const currentDate = new Date();
  if (currentDate > eventDate) throw Errors.badRequest("Invalid event date");

  // Validate hall exists + active
  const hall = await HallModel.findOne({ _id: hallId, isActive: true });
  if (!hall) throw Errors.notFound("Hall not found or inactive");

  // Validate slot code exists for this hall
  const slotDef = hall.slotDefinitions.find((s) => s.code === slotCode);
  if (!slotDef) throw Errors.badRequest("Invalid slot code for this hall");

  // Get conflicting slots (handle both custom and fallback)
  const conflictingSlots = slotDef.conflictsWith
    ? [slotCode, ...(slotDef.conflictsWith ?? [])]
    : getConflictingSlots(slotCode as any);

  // Check for existing confirmed/blocked bookings
  const startOfDay = new Date(eventDate);
  startOfDay.setUTCHours(0, 0, 0, 0);

  const endOfDay = new Date(eventDate);
  endOfDay.setUTCHours(23, 59, 59, 999);

  const existingBooking = await BookingModel.findOne({
    hallId,
    eventDate: { $gte: startOfDay, $lte: endOfDay },
    slotCode: { $in: conflictingSlots },
    status: { $in: ["CONFIRMED", "BLOCKED"] },
  })
    .select("bookingNumber")
    .lean();

  if (existingBooking) {
    return {
      available: false,
      reason: "BOOKED",
      bookedBy: existingBooking.bookingNumber,
    };
  }

  // Check for active holds
  const activeHold = await SlotHoldModel.findOne({
    hallId,
    eventDate: { $gte: startOfDay, $lte: endOfDay },
    slotCode: { $in: conflictingSlots },
    status: "HOLD",
    expiresAt: { $gt: new Date() },
  })
    .select("expiresAt")
    .lean();

  if (activeHold) {
    return {
      available: false,
      reason: "HELD",
      heldUntil: activeHold.expiresAt,
    };
  }

  return { available: true, reason: null };
}

// ═══════════════════════════════════════════════════════════════════════════════
// Calendar Building
// ═══════════════════════════════════════════════════════════════════════════════

export interface ICalendarSlot {
  code: string;
  status: "BOOKED" | "HELD" | "AVAILABLE" | "UNAVAILABLE";
  expiresAt?: Date;
  bookedBy?: string;
}

export interface ICalendarDay {
  date: string;
  slots: ICalendarSlot[];
}

/**
 * Builds a calendar view of slot availability for a month.
 * Handles conflict resolution and status determination.
 *
 * Returns array of days with slots and their availability status
 */
export async function buildMonthCalendar(
  hallId: string | Types.ObjectId,
  month: number, // 1-12
  year: number
): Promise<ICalendarDay[]> {
  // Validate and get hall
  const hall = await HallModel.findById(hallId);
  if (!hall || !hall.isActive) {
    throw Errors.notFound("Hall not found or inactive");
  }

  const slots = hall.slotDefinitions;

  // Calculate date range for month
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0); // Last day of month

  // Fetch all bookings and holds for this month
  const [bookings, holds] = await Promise.all([
    BookingModel.find({
      hallId,
      eventDate: { $gte: startDate, $lte: endDate },
      status: { $in: ["CONFIRMED", "BLOCKED"] },
    })
      .select("eventDate slotCode bookingNumber")
      .lean(),
    SlotHoldModel.find({
      hallId,
      eventDate: { $gte: startDate, $lte: endDate },
      status: "HOLD",
      expiresAt: { $gt: new Date() },
    })
      .select("eventDate slotCode expiresAt")
      .lean(),
  ]);

  // Build calendar day by day
  const calendar: ICalendarDay[] = [];
  const currentDate = new Date(startDate);

  while (currentDate <= endDate) {
    const dateString = currentDate.toISOString().split("T")[0]!;
    const dayData: ICalendarDay = {
      date: dateString,
      slots: [],
    };

    for (const slotDef of slots) {
      const slotCode = slotDef.code;
      const conflictingSlots = slotDef.conflictsWith
        ? [slotCode, ...(slotDef.conflictsWith ?? [])]
        : getConflictingSlots(slotCode as any);

      // Check if this slot is booked
      const bookedSlot = bookings.find(
        (b: any) =>
          new Date(b.eventDate).toDateString() === currentDate.toDateString() &&
          conflictingSlots.includes(b.slotCode)
      );

      if (bookedSlot) {
        dayData.slots.push({
          code: slotCode,
          status: "BOOKED",
          bookedBy: bookedSlot.bookingNumber,
        });
        continue;
      }

      // Check if this slot is held
      const heldSlot = holds.find(
        (h: any) =>
          new Date(h.eventDate).toDateString() === currentDate.toDateString() &&
          conflictingSlots.includes(h.slotCode)
      );

      if (heldSlot) {
        dayData.slots.push({
          code: slotCode,
          status: "HELD",
          expiresAt: heldSlot.expiresAt,
        });
        continue;
      }

      // Check if unavailable due to conflicting slot being booked/held
      const isUnavailable =
        bookings.some(
          (b: any) =>
            new Date(b.eventDate).toDateString() === currentDate.toDateString() &&
            (slotDef.conflictsWith ?? []).includes(b.slotCode)
        ) ||
        holds.some(
          (h: any) =>
            new Date(h.eventDate).toDateString() === currentDate.toDateString() &&
            (slotDef.conflictsWith ?? []).includes(h.slotCode)
        );

      dayData.slots.push({
        code: slotCode,
        status: isUnavailable ? "UNAVAILABLE" : "AVAILABLE",
      });
    }

    calendar.push(dayData);
    currentDate.setDate(currentDate.getDate() + 1);
  }

  return calendar;
}

// ═══════════════════════════════════════════════════════════════════════════════
// All Halls Availability Grid
// ═══════════════════════════════════════════════════════════════════════════════

export interface IHallSlotGrid {
  hallId: Types.ObjectId;
  hallName: string;
  slots: Record<string, string>; // { "MORNING": "AVAILABLE", "EVENING": "BOOKED" }
}

/**
 * Builds a grid showing availability for all halls on a specific date.
 * Useful for quick overview of what's available across the venue.
 */
export async function buildAllHallsAvailabilityGrid(eventDate: Date): Promise<IHallSlotGrid[]> {
  // Get all active halls
  const halls = await HallModel.find({ isActive: true }).lean();
  if (!halls.length) {
    throw Errors.notFound("No active halls found");
  }

  const hallIds = halls.map((h) => h._id);

  // Fetch all bookings and holds for this date across all halls
  const [bookings, holds] = await Promise.all([
    BookingModel.find({
      hallId: { $in: hallIds },
      eventDate,
      status: { $in: ["CONFIRMED", "BLOCKED"] },
    })
      .select("hallId slotCode bookingNumber")
      .lean(),
    SlotHoldModel.find({
      hallId: { $in: hallIds },
      eventDate,
      status: "HOLD",
      expiresAt: { $gt: new Date() },
    })
      .select("hallId slotCode")
      .lean(),
  ]);

  // Build grid for each hall
  const hallsGrid: IHallSlotGrid[] = halls.map((hall) => {
    const slots: Record<string, string> = {};
    const hallIdStr = hall._id!.toString();

    for (const slotDef of hall.slotDefinitions) {
      const slotCode = slotDef.code;
      const conflictingSlots = slotDef.conflictsWith
        ? [slotCode, ...(slotDef.conflictsWith ?? [])]
        : getConflictingSlots(slotCode as any);

      // Check if booked
      const isBooked = bookings.some(
        (b: any) => b.hallId.toString() === hallIdStr && conflictingSlots.includes(b.slotCode)
      );

      if (isBooked) {
        slots[slotCode] = "BOOKED";
        continue;
      }

      // Check if held
      const isHeld = holds.some(
        (h: any) => h.hallId.toString() === hallIdStr && conflictingSlots.includes(h.slotCode)
      );

      if (isHeld) {
        slots[slotCode] = "HELD";
        continue;
      }

      // Check if unavailable due to conflicting slot being booked/held
      const isUnavailable =
        bookings.some(
          (b: any) =>
            b.hallId.toString() === hallIdStr && (slotDef.conflictsWith ?? []).includes(b.slotCode)
        ) ||
        holds.some(
          (h: any) =>
            h.hallId.toString() === hallIdStr && (slotDef.conflictsWith ?? []).includes(h.slotCode)
        );

      slots[slotCode] = isUnavailable ? "UNAVAILABLE" : "AVAILABLE";
    }

    return {
      hallId: hall._id!,
      hallName: hall.name!,
      slots,
    };
  });

  return hallsGrid;
}
