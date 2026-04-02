import { Request, Response } from "express";
import { validateAsync } from "@/shared/validations";
import { generateInvoiceSchema } from "@/shared/validations/schemas/invoice.schema";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { Errors } from "@/shared/errors/AppError";
import { BookingModel } from "@/models/bookings/bookings.model";
import { buildAndSaveInvoice } from "@/services/invoice.service";

/**
 * POST /api/bookings/:bookingId/invoice
 *
 * Generates invoice for a booking and saves to database.
 * Supports regenerating existing invoices with new timestamp and number.
 *
 * FLOW:
 * STEP 1 — Validate Booking (exists, status is CONFIRMED/COMPLETED)
 * STEP 2 — Check for existing invoice (unless regenerate requested)
 * STEP 3 — Fetch restaurant settings
 * STEP 4 — Build invoice object (number, restaurant, customer, GST, totals, amount in words)
 * STEP 5 — Save invoice to booking atomically
 * STEP 6 — Return invoice data for PDF generation
 */
export const generateInvoice = async (req: Request, res: Response) => {
  // ─────────────────────────────────────────────────────────────────────────
  // STEP 1 — Validate Booking
  // ─────────────────────────────────────────────────────────────────────────

  const {
    params: { bookingId },
    query: { regenerate } = {},
  } = await validateAsync(generateInvoiceSchema, req);

  const booking = await BookingModel.findById(bookingId);
  if (!booking) {
    throw Errors.notFound("Booking not found");
  }

  // Invoice can only be generated for CONFIRMED and COMPLETED bookings
  if (booking.status !== "CONFIRMED" && booking.status !== "COMPLETED") {
    throw Errors.badRequest(
      `Invoice can only be generated for CONFIRMED or COMPLETED bookings. Current status: ${booking.status}`
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 2 — Check for existing invoice
  // ─────────────────────────────────────────────────────────────────────────

  const shouldRegenerate = regenerate === true;

  if (booking.invoice && !shouldRegenerate) {
    return ResponseFormatter.success(res, "Invoice already exists", {
      invoice: booking.invoice,
      isExisting: true,
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 3 — Fetch restaurant settings (handled in buildAndSaveInvoice)
  // STEP 4 — Build invoice object
  // STEP 5 — Save invoice to booking atomically
  // ─────────────────────────────────────────────────────────────────────────

  const invoice = await buildAndSaveInvoice(bookingId, booking, shouldRegenerate);

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 6 — Return invoice data for PDF generation
  // ─────────────────────────────────────────────────────────────────────────

  return ResponseFormatter.success(
    res,
    "Invoice generated successfully",
    {
      invoice,
      isNewlyGenerated: true,
    },
    201
  );
};
