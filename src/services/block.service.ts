import { Types } from "mongoose";
import { BookingModel } from "@/models/bookings/bookings.model";
import { HallModel } from "@/models/banquet/halls.model";
import { generateBookingNumber } from "@/services/booking.service";
import { Errors } from "@/shared/errors/AppError";

// ═══════════════════════════════════════════════════════════════════════════════
// I1 — Block Slot
// ═══════════════════════════════════════════════════════════════════════════════

interface IBlockSlotInput {
  hallId: string;
  eventDate: string;
  slotCode: string;
  reason?: string;
  userId: string;
}

export async function blockSlot(input: IBlockSlotInput) {
  const { hallId, eventDate, slotCode, reason, userId } = input;

  // Validate hall
  const hall = await HallModel.findOne({ _id: hallId, isActive: true });
  if (!hall) throw Errors.notFound("Hall not found or inactive");

  // Validate slot code
  const slotDef = hall.slotDefinitions.find((s) => s.code === slotCode);
  if (!slotDef) throw Errors.badRequest("Invalid slot code for this hall");

  const parsedDate = new Date(eventDate);
  parsedDate.setHours(0, 0, 0, 0);

  if (parsedDate < new Date(new Date().setHours(0, 0, 0, 0))) {
    throw Errors.badRequest("Cannot block slots in the past");
  }

  // Check for existing booking or block
  const existing = await BookingModel.findOne({
    hallId,
    eventDate: parsedDate,
    slotCode,
    status: { $in: ["CONFIRMED", "BLOCKED"] },
  });

  if (existing) {
    throw Errors.conflict(`Slot already ${existing.status === "BLOCKED" ? "blocked" : "booked"}`);
  }

  // Create a system customer placeholder for blocked slots
  const bookingNumber = await generateBookingNumber();
  const now = new Date();

  const blockedBooking = await BookingModel.create({
    bookingNumber,
    customerId: new Types.ObjectId(userId), // Use admin user as placeholder
    hallId: new Types.ObjectId(hallId),
    hallSnapshot: { name: hall.name },
    eventDate: parsedDate,
    slotCode,
    status: "BLOCKED",
    specialRequests: reason ?? "Admin blocked slot",
    createdAt: now,
    updatedAt: now,
    createdBy: new Types.ObjectId(userId),
    updatedBy: new Types.ObjectId(userId),
  });

  return {
    bookingId: blockedBooking._id,
    bookingNumber: blockedBooking.bookingNumber,
    hallName: hall.name,
    eventDate: parsedDate,
    slotCode,
    status: "BLOCKED",
    reason: reason ?? "Admin blocked slot",
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// I2 — Unblock Slot
// ═══════════════════════════════════════════════════════════════════════════════

export async function unblockSlot(bookingId: string, userId: string) {
  const booking = await BookingModel.findById(bookingId).lean();
  if (!booking) throw Errors.notFound("Booking not found");

  if (booking.status !== "BLOCKED") {
    throw Errors.badRequest("Only BLOCKED slots can be unblocked");
  }

  const now = new Date();
  await BookingModel.updateOne(
    { _id: bookingId },
    {
      $set: {
        status: "CANCELLED",
        updatedAt: now,
        updatedBy: new Types.ObjectId(userId),
      },
    }
  );

  return {
    bookingId,
    bookingNumber: booking.bookingNumber,
    previousStatus: "BLOCKED",
    newStatus: "CANCELLED",
    message: "Slot unblocked successfully",
  };
}
