import { z } from "zod";
import { Types } from "mongoose";

export const cancelBookingSchema = z.object({
  params: z.object({
    bookingId: z
      .string()
      .refine((val) => Types.ObjectId.isValid(val), "bookingId must be a valid MongoDB ObjectId"),
  }),

  body: z.object({
    reason: z.string().min(1, "Cancellation reason is required"),
    preview: z.boolean().optional(),
  }),
});

export type CancelBookingRequest = z.infer<typeof cancelBookingSchema>;
