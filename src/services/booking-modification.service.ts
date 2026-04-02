import { Types } from "mongoose";
import { BookingModel } from "@/models/bookings/bookings.model";
import { AddOnModel } from "@/models/banquet/add-ons.model";
import { calculateBookingPricing } from "@/services/booking.service";
import { Errors } from "@/shared/errors/AppError";
import { TEditBookingBody } from "@/shared/validations/schemas/booking-modification.schema";

// ═══════════════════════════════════════════════════════════════════════════════
// H1 — Edit Non-Pricing Fields (+ guest count recalc)
// ═══════════════════════════════════════════════════════════════════════════════

export async function editBookingDetails(
  bookingId: string,
  updates: TEditBookingBody,
  userId: string
) {
  const booking = await BookingModel.findById(bookingId).lean();
  if (!booking) throw Errors.notFound("Booking not found");

  if (["CANCELLED", "COMPLETED", "BLOCKED"].includes(booking.status)) {
    throw Errors.badRequest(`Cannot edit a ${booking.status} booking`);
  }

  const now = new Date();
  const $set: Record<string, unknown> = {
    updatedAt: now,
    updatedBy: new Types.ObjectId(userId),
  };

  // Simple field updates
  if (updates.occasionType !== undefined) $set.occasionType = updates.occasionType;
  if (updates.specialRequests !== undefined) $set.specialRequests = updates.specialRequests;
  if (updates.internalNotes !== undefined) $set.internalNotes = updates.internalNotes;

  // Guest count change triggers pricing recalculation
  let updatedPricing = null;
  if (updates.expectedGuests !== undefined && updates.expectedGuests !== booking.expectedGuests) {
    $set.expectedGuests = updates.expectedGuests;

    // Determine current extra menu charge per plate
    const extraMenuChargePerPlate = booking.menuSelection?.summary?.extraChargeTotalPerPlate
      ? Number(booking.menuSelection.summary.extraChargeTotalPerPlate.toString())
      : 0;

    updatedPricing = await calculateBookingPricing({
      pkg: booking.package!,
      addOns: booking.addOns ?? [],
      expectedGuests: updates.expectedGuests,
      hallId: booking.hallId,
      slotCode: booking.slotCode,
      eventDate: booking.eventDate,
      extraMenuChargePerPlate,
    });

    $set.pricing = updatedPricing;

    // Recalculate balance
    const totalPaid = booking.paymentSummary?.totalPaid
      ? Number(booking.paymentSummary.totalPaid.toString())
      : 0;
    const totalRefunded = booking.paymentSummary?.totalRefunded
      ? Number(booking.paymentSummary.totalRefunded.toString())
      : 0;
    const newGrandTotal = Number(updatedPricing.grandTotal?.toString());
    const newBalanceDue = newGrandTotal - totalPaid + totalRefunded;

    $set["paymentSummary.balanceDue"] = new Types.Decimal128(String(newBalanceDue));

    // Re-calc menu summary if guests changed and there are extra items
    if (booking.menuSelection?.summary) {
      const perPlateExtra = booking.menuSelection.summary.extraChargeTotalPerPlate
        ? Number(booking.menuSelection.summary.extraChargeTotalPerPlate.toString())
        : 0;
      const billableGuests = updatedPricing.guestCountForBilling ?? updates.expectedGuests;
      $set["menuSelection.summary.extraChargeTotalForGuestCount"] = new Types.Decimal128(
        String(perPlateExtra * billableGuests)
      );
    }
  }

  await BookingModel.updateOne({ _id: bookingId }, { $set });

  return {
    message: "Booking updated successfully",
    updatedFields: Object.keys(updates),
    pricingRecalculated: updatedPricing !== null,
    ...(updatedPricing && {
      newGrandTotal: Number(updatedPricing.grandTotal?.toString()),
    }),
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// H2 — Modify Add-Ons
// ═══════════════════════════════════════════════════════════════════════════════

interface IAddOnSelection {
  addOnId: string;
  quantity: number;
}

export async function modifyBookingAddOns(
  bookingId: string,
  addOnSelections: IAddOnSelection[],
  userId: string
) {
  const booking = await BookingModel.findById(bookingId).lean();
  if (!booking) throw Errors.notFound("Booking not found");

  if (["CANCELLED", "COMPLETED", "BLOCKED"].includes(booking.status)) {
    throw Errors.badRequest(`Cannot modify add-ons for a ${booking.status} booking`);
  }

  // Validate and build new add-on snapshots
  const addOnIds = addOnSelections.map((s) => s.addOnId);
  const addOns = await AddOnModel.find({ _id: { $in: addOnIds }, isActive: true }).lean();

  if (addOns.length !== addOnIds.length) {
    const foundIds = addOns.map((a) => a._id.toString());
    const missing = addOnIds.filter((id) => !foundIds.includes(id));
    throw Errors.badRequest(`Add-ons not found or inactive: ${missing.join(", ")}`);
  }

  // Build add-on snapshots
  const addOnSnapshots = addOnSelections.map((sel) => {
    const addOn = addOns.find((a) => a._id.toString() === sel.addOnId)!;
    const unitPrice = addOn.defaultUnitPrice ? Number(addOn.defaultUnitPrice.toString()) : 0;
    const totalPrice = unitPrice * sel.quantity;

    return {
      addOnId: addOn._id,
      code: addOn.code,
      name: addOn.name,
      quantity: sel.quantity,
      unitPrice: new Types.Decimal128(String(unitPrice)),
      totalPrice: new Types.Decimal128(String(totalPrice)),
    };
  });

  // Recalculate pricing
  const extraMenuChargePerPlate = booking.menuSelection?.summary?.extraChargeTotalPerPlate
    ? Number(booking.menuSelection.summary.extraChargeTotalPerPlate.toString())
    : 0;

  const updatedPricing = await calculateBookingPricing({
    pkg: booking.package!,
    addOns: addOnSnapshots,
    expectedGuests: booking.expectedGuests ?? 0,
    hallId: booking.hallId,
    slotCode: booking.slotCode,
    eventDate: booking.eventDate,
    extraMenuChargePerPlate,
  });

  // Update balance
  const totalPaid = booking.paymentSummary?.totalPaid
    ? Number(booking.paymentSummary.totalPaid.toString())
    : 0;
  const totalRefunded = booking.paymentSummary?.totalRefunded
    ? Number(booking.paymentSummary.totalRefunded.toString())
    : 0;
  const newGrandTotal = Number(updatedPricing.grandTotal?.toString());
  const newBalanceDue = newGrandTotal - totalPaid + totalRefunded;

  const now = new Date();
  await BookingModel.updateOne(
    { _id: bookingId },
    {
      $set: {
        addOns: addOnSnapshots,
        pricing: updatedPricing,
        "paymentSummary.balanceDue": new Types.Decimal128(String(newBalanceDue)),
        updatedAt: now,
        updatedBy: new Types.ObjectId(userId),
      },
    }
  );

  const previousGrandTotal = booking.pricing?.grandTotal
    ? Number(booking.pricing.grandTotal.toString())
    : 0;

  return {
    message: "Add-ons updated successfully",
    addOns: addOnSnapshots,
    pricingImpact: {
      previousGrandTotal,
      newGrandTotal,
      difference: newGrandTotal - previousGrandTotal,
      newBalanceDue,
    },
  };
}
