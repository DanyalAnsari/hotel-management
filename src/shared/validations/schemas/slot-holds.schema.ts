import { z } from "zod";
import { Types } from "mongoose";

/**
 * Schema for creating a slot hold.
 * Validates:
 *  - hallId (required) — must be valid MongoDB ObjectId
 *  - eventDate (required) — must be valid ISO date in future
 *  - slotCode (required) — must be non-empty string
 *  - customerId (required) — must be valid MongoDB ObjectId
 *  - enquiryId (optional) — must be valid MongoDB ObjectId if provided
 */
export const createSlotHoldSchema = z.object({
  body: z.object({
    hallId: z
      .string({ message: "hallId is required" })
      .refine((val) => Types.ObjectId.isValid(val), "Invalid Hall ID"),
    eventDate: z
      .string({ message: "eventDate is required" })
      .refine((val) => val.match(/^\d{4}-\d{2}-\d{2}/), "Invalid date format")
      .transform((val) => {
        const d = new Date(val);
        d.setUTCHours(0, 0, 0, 0);
        return d;
      })
      .refine((d) => {
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);
        return d >= today;
      }, "eventDate must be today or in the future"),
    slotCode: z
      .string({ message: "slotCode is required" })
      .refine((val) => val.length > 0, "slotCode cannot be empty"),
    customerId: z
      .string({ message: "customerId is required" })
      .refine((val) => Types.ObjectId.isValid(val), "Invalid customer ID"),
    enquiryId: z
      .string()
      .optional()
      .refine((val) => !val || Types.ObjectId.isValid(val), "Invalid enquiry ID"),
  }),
});

export type CreateSlotHoldRequest = z.infer<typeof createSlotHoldSchema>;
