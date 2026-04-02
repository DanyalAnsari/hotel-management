import { Request, Response } from "express";
import { validateAsync } from "@/shared/validations";
import { cancelBookingSchema } from "@/shared/validations/schemas/cancellation.schema";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { extractUserId } from "@/shared/utils/auth.utils";
import {
  validateBookingForCancellation,
  findApplicableCancellationPolicy,
  previewCancellation,
  applyCancellation,
  recordRefundPayment,
} from "@/services/cancellation.service";

/**
 * POST /api/bookings/:bookingId/cancel
 *
 * Cancels a booking with policy-based refund calculation.
 * Automatically creates refund payment if applicable and frees the slot.
 *
 * FLOW:
 * STEP 1 — Validate Booking (exists, status not CANCELLED/COMPLETED)
 * STEP 2 — Determine applicable cancellation policy
 * STEP 3 — Calculate refund amount based on days before event
 * STEP 4 — Preview mode (optional, returns calculation without applying)
 * STEP 5 — Apply cancellation (update booking, snapshot policy, record reason)
 * STEP 6 — Update booking status to CANCELLED
 * STEP 7 — Auto-create refund payment (if refundAmount > 0)
 * STEP 8 — Slot automatically freed (unique partial index handles this)
 * STEP 9 — Return cancellation summary
 * STEP 10 — (Customer stats optional - not implemented)
 */
export const cancelBooking = async (req: Request, res: Response) => {
  // ─────────────────────────────────────────────────────────────────────────
  // STEP 1 — Validate Booking
  // ─────────────────────────────────────────────────────────────────────────

  const {
    params: { bookingId },
    body: { reason, preview = false },
  } = await validateAsync(cancelBookingSchema, req);

  const booking = await validateBookingForCancellation(bookingId);
  const userId = extractUserId(req);

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 2 — Determine Cancellation Policy
  // ─────────────────────────────────────────────────────────────────────────

  const policy = await findApplicableCancellationPolicy(booking);

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 3 — Calculate Refund Amount
  // ─────────────────────────────────────────────────────────────────────────

  const previewData = await previewCancellation(booking, policy);

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 4 — Preview Mode (Optional)
  // ─────────────────────────────────────────────────────────────────────────

  if (preview === true) {
    return ResponseFormatter.success(res, "Cancellation preview", previewData);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 5 — Apply Cancellation
  // STEP 6 — Update Booking Status (embedded in Step 5)
  // ─────────────────────────────────────────────────────────────────────────

  const cancellationResult = await applyCancellation(
    bookingId,
    booking,
    reason,
    policy,
    userId
  );

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 7 — Auto-create Refund Payment
  // ─────────────────────────────────────────────────────────────────────────

  if (cancellationResult.refundAmount > 0) {
    // Fetch fresh booking after cancellation update
    const BookingModel = require("@/models/bookings/bookings.model").BookingModel;
    const updatedBooking = await BookingModel.findById(bookingId);

    if (updatedBooking) {
      await recordRefundPayment(bookingId, cancellationResult.refundAmount, updatedBooking, userId);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 8 — Slot is Now Free
  // ─────────────────────────────────────────────────────────────────────────
  // (Automatic via unique partial index on CONFIRMED/BLOCKED status)

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 9 — Return Cancellation Summary
  // ─────────────────────────────────────────────────────────────────────────

  return ResponseFormatter.success(res, "Booking cancelled successfully", cancellationResult, 200);
};
