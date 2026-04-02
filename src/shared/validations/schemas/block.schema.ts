import { z } from "zod";
import { Types } from "mongoose";

// ============================================================================
// POST /api/bookings/block — Block a slot
// ============================================================================
export const blockSlotBodySchema = z.object({
  hallId: z.string().refine((id) => Types.ObjectId.isValid(id), "Invalid hall ID"),
  eventDate: z.string().refine((d) => !isNaN(Date.parse(d)), "Invalid date"),
  slotCode: z.string().min(1, "Slot code is required"),
  reason: z.string().max(500).optional(),
});

export type TBlockSlotBody = z.infer<typeof blockSlotBodySchema>;

// ============================================================================
// POST /api/bookings/:bookingId/unblock — Unblock a slot
// ============================================================================
export const unblockSlotParamsSchema = z.object({
  bookingId: z.string().refine((id) => Types.ObjectId.isValid(id), "Invalid booking ID"),
});
