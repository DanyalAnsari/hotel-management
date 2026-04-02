import { z } from "zod";
import { Types } from "mongoose";

// ============================================================================
// PATCH /api/bookings/:bookingId — Edit booking non-pricing fields
// ============================================================================
export const editBookingParamsSchema = z.object({
  bookingId: z.string().refine((id) => Types.ObjectId.isValid(id), "Invalid booking ID"),
});

export const editBookingBodySchema = z.object({
  expectedGuests: z.number().int().min(1).optional(),
  occasionType: z.string().max(100).optional(),
  specialRequests: z.string().max(1000).optional(),
  internalNotes: z.string().max(1000).optional(),
});

export type TEditBookingBody = z.infer<typeof editBookingBodySchema>;

// ============================================================================
// PUT /api/bookings/:bookingId/add-ons — Modify add-ons
// ============================================================================
export const modifyAddOnsParamsSchema = z.object({
  bookingId: z.string().refine((id) => Types.ObjectId.isValid(id), "Invalid booking ID"),
});

export const modifyAddOnsBodySchema = z.object({
  addOnSelections: z
    .array(
      z.object({
        addOnId: z.string().refine((id) => Types.ObjectId.isValid(id), {
          message: "Invalid add-on ID",
        }),
        quantity: z.number().int().min(1).max(100),
      })
    )
    .min(0),
});

export type TModifyAddOnsBody = z.infer<typeof modifyAddOnsBodySchema>;
