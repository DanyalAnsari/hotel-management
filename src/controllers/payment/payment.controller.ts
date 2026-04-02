import { Request, Response } from "express";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { validateAsync } from "@/shared/validations";
import { createPaymentSchema } from "@/shared/validations/schemas/payment.schema";
import { extractUserId } from "@/shared/utils/auth.utils";
import {
  validateBookingForPayment,
  validatePaymentAmount,
  checkForDuplicatePayment,
  createPaymentEntry,
  processPaymentAndUpdateBooking,
} from "@/services/payment.service";

/**
 * POST /api/bookings/:bookingId/payments
 *
 * Records a payment against a booking.
 * Supports ADVANCE, FINAL, and REFUND payment types.
 * Automatically transitions booking from PENDING_ADVANCE to CONFIRMED when advance requirement is met.
 *
 * FLOW:
 * STEP 1 — Validate Booking (exists, not cancelled, correct status for payment)
 * STEP 2 — Validate Payment (amount constraints, date validation)
 * STEP 3 — Check for Duplicate (UTR, reference number)
 * STEP 4 — Create Payment Entry
 * STEP 5 — Update Booking Atomically (payment + summary)
 * STEP 6 — Status Transition (PENDING_ADVANCE → CONFIRMED if advance met)
 * STEP 7 — Return Updated Booking
 */
export const addPaymentToBooking = async (req: Request, res: Response) => {
  // ─────────────────────────────────────────────────────────────────────────
  // STEP 1 — Validate Booking
  // ─────────────────────────────────────────────────────────────────────────

  const {
    params: { bookingId },
    body: { type, method, amount, paymentDate, referenceNumber, gateway },
  } = await validateAsync(createPaymentSchema, req);

  const booking = await validateBookingForPayment(bookingId, type);

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 2 — Validate Payment
  // ─────────────────────────────────────────────────────────────────────────

  const paymentInput = {
    type,
    method,
    amount,
    paymentDate,
    referenceNumber,
    gateway,
  };

  validatePaymentAmount(booking, paymentInput);

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 3 — Check for Duplicate
  // ─────────────────────────────────────────────────────────────────────────

  await checkForDuplicatePayment(booking, paymentInput);

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 4 — Create Payment Entry
  // ─────────────────────────────────────────────────────────────────────────

  const userId = extractUserId(req);
  const paymentEntry = createPaymentEntry(paymentInput, userId);

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 5 — Update Booking Atomically
  // ─────────────────────────────────────────────────────────────────────────
  // (STEP 6 status transition happens within this function)
  // ─────────────────────────────────────────────────────────────────────────

  const updatedBooking = await processPaymentAndUpdateBooking(
    bookingId,
    booking,
    paymentEntry,
    userId
  );

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 7 — Return Updated Booking
  // ─────────────────────────────────────────────────────────────────────────

  return ResponseFormatter.success(
    res,
    "Payment recorded successfully",
    {
      booking: updatedBooking,
      payment: paymentEntry,
      transitionedToConfirmed:
        updatedBooking.status === "CONFIRMED" && booking.status === "PENDING_ADVANCE",
    },
    201
  );
};
