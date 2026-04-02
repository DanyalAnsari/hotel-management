import { Types } from "mongoose";
import { BookingModel, IBooking } from "@/models/bookings/bookings.model";
import { Errors } from "@/shared/errors/AppError";
import { IBookingPayment } from "@/models/bookings/payment/booking-payment.model";
import { RestaurantSettingsModel } from "@/models/restaurant/restaurant-setting.model";

// ═══════════════════════════════════════════════════════════════════════════════
// Payment Validation & Processing
// ═══════════════════════════════════════════════════════════════════════════════

export interface IPaymentInput {
  type: "ADVANCE" | "FINAL" | "REFUND";
  method: "UPI" | "CASH" | "CARD" | "NEFT" | "CHEQUE";
  amount: number;
  paymentDate: Date;
  referenceNumber?: string;
  gateway?: {
    provider?: string;
    transactionId?: string;
    upi?: { vpa?: string; utr?: string };
  };
}

/**
 * Validates booking is in correct state to accept payment.
 * Throws errors if booking cannot accept payment.
 * Returns the booking document.
 */
export async function validateBookingForPayment(
  bookingId: string | Types.ObjectId,
  paymentType: "ADVANCE" | "FINAL" | "REFUND"
): Promise<IBooking> {
  const booking = await BookingModel.findById(bookingId);
  if (!booking) throw Errors.notFound("Booking not found");

  // Cannot add payments to cancelled bookings
  if (booking.status === "CANCELLED") {
    throw Errors.badRequest("Cannot add payment to cancelled booking");
  }

  // Completed bookings can only receive refunds
  if (booking.status === "COMPLETED" && paymentType !== "REFUND") {
    throw Errors.badRequest("Booking already completed, only refunds allowed");
  }

  return booking;
}

/**
 * Validates payment amount against booking balance rules.
 */
export function validatePaymentAmount(booking: IBooking, paymentInput: IPaymentInput): void {
  const { type, amount } = paymentInput;
  const paymentSummary = booking.paymentSummary!;
  const grandTotal = booking.pricing!.grandTotal
    ? Number(booking.pricing?.grandTotal.toString())
    : 0;

  if (amount <= 0) {
    throw Errors.badRequest("Payment amount must be positive");
  }

  if (type === "REFUND") {
    // Refund cannot exceed total paid minus already refunded
    const totalPaid = paymentSummary.totalPaid ? Number(paymentSummary.totalPaid.toString()) : 0;
    const totalRefunded = paymentSummary.totalRefunded
      ? Number(paymentSummary.totalRefunded.toString())
      : 0;
    const refundableAmount = totalPaid - totalRefunded;

    if (amount > refundableAmount) {
      throw Errors.badRequest(`Refund exceeds refundable amount (₹${refundableAmount.toFixed(2)})`);
    }
  } else {
    // ADVANCE or FINAL: payment cannot exceed balance due
    const balanceDue = paymentSummary.balanceDue
      ? Number(paymentSummary.balanceDue.toString())
      : grandTotal;

    if (amount > balanceDue) {
      throw Errors.badRequest(`Payment exceeds balance due (₹${balanceDue.toFixed(2)})`);
    }
  }
}

/**
 * Checks for duplicate payments by UTR or reference number.
 */
export async function checkForDuplicatePayment(
  booking: IBooking,
  paymentInput: IPaymentInput
): Promise<void> {
  const existingPayments = booking.payments || [];

  // Check for duplicate UTR
  if (paymentInput.gateway?.upi?.utr) {
    const duplicateUTR = existingPayments.find(
      (p) => p.gateway?.upi?.utr === paymentInput.gateway!.upi!.utr
    );
    if (duplicateUTR) {
      throw Errors.conflict(`Duplicate UTR: ${paymentInput.gateway.upi.utr} already recorded`);
    }
  }

  // Check for duplicate reference number
  if (paymentInput.referenceNumber) {
    const duplicateRef = existingPayments.find(
      (p) => p.referenceNumber === paymentInput.referenceNumber
    );
    if (duplicateRef) {
      throw Errors.conflict(
        `Duplicate reference number: ${paymentInput.referenceNumber} already recorded`
      );
    }
  }
}

/**
 * Creates a payment entry object.
 */
export function createPaymentEntry(
  paymentInput: IPaymentInput,
  userId?: Types.ObjectId
): IBookingPayment {
  const now = new Date();

  return {
    paymentId: new Types.ObjectId(),
    type: paymentInput.type,
    method: paymentInput.method,
    status: "SUCCESS", // Manual entry always succeeds
    amount: new Types.Decimal128(String(paymentInput.amount)),
    paymentDate: paymentInput.paymentDate,
    gateway: paymentInput.gateway || undefined,
    referenceNumber: paymentInput.referenceNumber || undefined,
    createdAt: now,
    createdBy: userId,
  };
}

/**
 * Updates booking with payment and calculates new summary.
 * Performs atomic update with status transition check.
 */
export async function processPaymentAndUpdateBooking(
  bookingId: string | Types.ObjectId,
  booking: IBooking,
  paymentEntry: IBookingPayment,
  userId?: Types.ObjectId
): Promise<IBooking> {
  const now = new Date();
  const grandTotal = booking.pricing!.grandTotal
    ? Number(booking.pricing?.grandTotal.toString())
    : 0;

  let updateQuery: any = {
    $push: { payments: paymentEntry },
    $set: {
      updatedAt: now,
      updatedBy: userId,
    },
  };

  if (paymentEntry.type === "REFUND") {
    // Handle refund
    const currentTotalRefunded = booking.paymentSummary!.totalRefunded
      ? Number(booking.paymentSummary?.totalRefunded.toString())
      : 0;
    const newTotalRefunded = currentTotalRefunded + Number(paymentEntry.amount);
    const currentTotalPaid = booking.paymentSummary!.totalPaid
      ? Number(booking.paymentSummary?.totalPaid.toString())
      : 0;
    const newBalanceDue = grandTotal - currentTotalPaid + newTotalRefunded;

    updateQuery.$set["paymentSummary.totalRefunded"] = new Types.Decimal128(
      String(newTotalRefunded)
    );
    updateQuery.$set["paymentSummary.balanceDue"] = new Types.Decimal128(
      String(Math.max(0, newBalanceDue))
    );
  } else {
    // Handle ADVANCE or FINAL
    const currentTotalPaid = booking.paymentSummary!.totalPaid
      ? Number(booking.paymentSummary?.totalPaid.toString())
      : 0;
    const newTotalPaid = currentTotalPaid + Number(paymentEntry.amount);
    const currentTotalRefunded = booking.paymentSummary!.totalRefunded
      ? Number(booking.paymentSummary?.totalRefunded.toString())
      : 0;
    const newBalanceDue = grandTotal - newTotalPaid + currentTotalRefunded;

    updateQuery.$set["paymentSummary.totalPaid"] = new Types.Decimal128(String(newTotalPaid));
    updateQuery.$set["paymentSummary.balanceDue"] = new Types.Decimal128(
      String(Math.max(0, newBalanceDue))
    );

    // Check for status transition to CONFIRMED
    if (booking.status === "PENDING_ADVANCE" && paymentEntry.type === "ADVANCE") {
      const settings = await RestaurantSettingsModel.findById("singleton");
      const advanceRequiredPercent = settings?.bookingSettings?.advanceRequiredPercent ?? 20;
      const requiredAdvance = (grandTotal * advanceRequiredPercent) / 100;

      if (newTotalPaid >= requiredAdvance) {
        updateQuery.$set.status = "CONFIRMED";
        updateQuery.$push.statusHistory = {
          from: "PENDING_ADVANCE",
          to: "CONFIRMED",
          changedAt: now,
          changedBy: userId,
          note: `Advance payment of ₹${Number(paymentEntry.amount)!.toFixed(2)} received. Minimum advance requirement met.`,
        };
      }
    }
  }

  // Atomic update
  const updatedBooking = await BookingModel.findByIdAndUpdate(bookingId, updateQuery, {
    new: true,
  });

  if (!updatedBooking) {
    throw Errors.internal("Failed to update booking with payment");
  }

  return updatedBooking;
}
