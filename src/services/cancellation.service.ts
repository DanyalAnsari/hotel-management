import { Types } from "mongoose";
import { BookingModel, IBooking } from "@/models/bookings/bookings.model";
import { HallModel } from "@/models/banquet/halls.model";
import { CancellationPolicyModel, ICancellationPolicy } from "@/models/banquet/cancelltaion-policies.model";
import { Errors } from "@/shared/errors/AppError";

// ═══════════════════════════════════════════════════════════════════════════════
// Cancellation & Refund Logic
// ═══════════════════════════════════════════════════════════════════════════════

export interface ICancellationPreview {
  daysBefore: number;
  policyName: string;
  refundPercent: number;
  totalPaid: number;
  refundAmount: number;
  message: string;
}

export interface ICancellationResult {
  bookingNumber: string;
  status: string;
  refundAmount: number;
  refundPercent: number;
  daysBefore: number;
  policyApplied: string;
}

/**
 * Validates booking can be cancelled.
 */
export async function validateBookingForCancellation(
  bookingId: string | Types.ObjectId
): Promise<IBooking> {
  const booking = await BookingModel.findById(bookingId);
  if (!booking) {
    throw Errors.notFound("Booking not found");
  }

  if (booking.status === "CANCELLED") {
    throw Errors.badRequest("Booking is already cancelled");
  }

  if (booking.status === "COMPLETED") {
    throw Errors.badRequest("Cannot cancel a completed booking");
  }

  return booking;
}

/**
 * Finds applicable cancellation policy for a booking.
 * Prioritizes hall-specific policy, then defaults to first active global policy.
 */
export async function findApplicableCancellationPolicy(
  booking: IBooking
): Promise<ICancellationPolicy> {
  const hall = await HallModel.findById(booking.hallId);

  // Check hall's default policy
  if (hall?.defaultCancellationPolicyId) {
    const policy = await CancellationPolicyModel.findOne({
      _id: hall.defaultCancellationPolicyId,
      isActive: true,
    });
    if (policy) return policy;
  }

  // Fallback to first active global policy
  const fallbackPolicy = await CancellationPolicyModel.findOne({
    appliesToHalls: null,
    isActive: true,
  });

  if (fallbackPolicy) return fallbackPolicy;

  // If no policy exists, throw error
  throw Errors.internal("No active cancellation policy configured");
}

/**
 * Calculates days until event and applies policy to determine refund percentage.
 */
export function calculateRefundPercent(booking: IBooking, policy: ICancellationPolicy): number {
  const now = new Date();
  const eventDate = new Date(booking.eventDate);
  const diffMs = eventDate.getTime() - now.getTime();
  const daysBefore = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  // Sort rules by daysBefore (descending) and find matching rule
  const sortedRules = [...policy.rules].sort((a, b) => b.daysBefore - a.daysBefore);

  for (const rule of sortedRules) {
    if (daysBefore >= rule.daysBefore) {
      return rule.refundPercent;
    }
  }

  // If no rule matches (cancellation too close), return 0% refund
  return 0;
}

/**
 * Calculates refund amount and days before event.
 */
export interface IRefundCalculation {
  daysBefore: number;
  refundPercent: number;
  eligibleForRefund: number;
  refundAmount: number;
}

export function calculateRefund(
  booking: IBooking,
  refundPercent: number
): IRefundCalculation {
  const now = new Date();
  const eventDate = new Date(booking.eventDate);
  const diffMs = eventDate.getTime() - now.getTime();
  const daysBefore = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  const totalPaid = booking.paymentSummary?.totalPaid
    ? Number(booking.paymentSummary.totalPaid.toString())
    : 0;

  const alreadyRefunded = booking.paymentSummary?.totalRefunded
    ? Number(booking.paymentSummary.totalRefunded.toString())
    : 0;

  const eligibleForRefund = totalPaid - alreadyRefunded;
  const refundAmount = eligibleForRefund * (refundPercent / 100);

  return {
    daysBefore,
    refundPercent,
    eligibleForRefund,
    refundAmount,
  };
}

/**
 * Generates cancellation preview without applying it.
 */
export async function previewCancellation(
  booking: IBooking,
  policy: ICancellationPolicy
): Promise<ICancellationPreview> {
  const refundPercent = calculateRefundPercent(booking, policy);
  const { daysBefore, refundAmount } = calculateRefund(booking, refundPercent);

  return {
    daysBefore,
    policyName: policy.name,
    refundPercent,
    totalPaid: booking.paymentSummary?.totalPaid
      ? Number(booking.paymentSummary.totalPaid.toString())
      : 0,
    refundAmount,
    message: `Customer will receive ₹${refundAmount.toFixed(2)} refund (${refundPercent}%)`,
  };
}

/**
 * Applies cancellation to booking and records refund payment if applicable.
 */
export async function applyCancellation(
  bookingId: string | Types.ObjectId,
  booking: IBooking,
  reason: string,
  policy: ICancellationPolicy,
  userId?: Types.ObjectId
): Promise<ICancellationResult> {
  const now = new Date();
  const refundPercent = calculateRefundPercent(booking, policy);
  const { daysBefore, refundAmount } = calculateRefund(booking, refundPercent);

  // Build cancellation policy snapshot
  const cancellationPolicySnapshot = {
    policyId: policy._id,
    policyName: policy.name,
    rules: policy.rules,
    daysBefore,
    refundPercent,
  };

  // Build status history entry
  const statusHistoryEntry = {
    from: booking.status,
    to: "CANCELLED",
    changedAt: now,
    changedBy: userId,
    note: `Cancelled. Reason: ${reason}. Refund: ₹${refundAmount.toFixed(2)} (${refundPercent}%)`,
  };

  // Update booking with cancellation
  const updatedBooking = await BookingModel.findByIdAndUpdate(
    bookingId,
    {
      $set: {
        status: "CANCELLED",
        "cancellation.status": "CANCELLED",
        "cancellation.cancelledAt": now,
        "cancellation.cancelledBy": userId,
        "cancellation.reason": reason,
        "cancellation.cancellationPolicySnapshot": cancellationPolicySnapshot,
        "cancellation.refundAmount": new (require("mongoose").Types.Decimal128)(String(refundAmount)),
        updatedAt: now,
        updatedBy: userId,
      },
      $push: {
        statusHistory: statusHistoryEntry,
      },
    },
    { new: true }
  );

  if (!updatedBooking) {
    throw Errors.internal("Failed to apply cancellation");
  }

  return {
    bookingNumber: booking.bookingNumber,
    status: "CANCELLED",
    refundAmount,
    refundPercent,
    daysBefore,
    policyApplied: policy.name,
  };
}

/**
 * Records refund payment if refund amount > 0.
 * This uses the payment service internally but avoids circular dependency.
 */
export async function recordRefundPayment(
  bookingId: string | Types.ObjectId,
  refundAmount: number,
  booking: IBooking,
  userId?: Types.ObjectId
): Promise<void> {
  if (refundAmount <= 0) return;

  // Import payment service here to avoid circular dependency
  const { createPaymentEntry, processPaymentAndUpdateBooking } = await import(
    "@/services/payment.service.js"
  );

  const refundPaymentInput = {
    type: "REFUND" as const,
    method: "CASH" as const,
    amount: refundAmount,
    paymentDate: new Date(),
    referenceNumber: `REF-${booking.bookingNumber}`,
  };

  const paymentEntry = createPaymentEntry(refundPaymentInput, userId);

  // Update booking with refund payment
  await processPaymentAndUpdateBooking(bookingId, booking, paymentEntry, userId);
}
