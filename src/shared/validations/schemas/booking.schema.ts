import { z } from "zod";
import { Types } from "mongoose";

export const createBookingSchema = z.object({
  body: z
    .object({
      enquiryId: z
        .string()
        .optional()
        .refine(
          (val) => !val || Types.ObjectId.isValid(val),
          "enquiryId must be a valid MongoDB ObjectId"
        ),

      slotHoldId: z
        .string()
        .optional()
        .refine(
          (val) => !val || Types.ObjectId.isValid(val),
          "slotHoldId must be a valid MongoDB ObjectId"
        ),

      customerId: z
        .string()
        .refine(
          (val) => Types.ObjectId.isValid(val),
          "customerId must be a valid MongoDB ObjectId"
        ),

      hallId: z
        .string()
        .refine((val) => Types.ObjectId.isValid(val), "hallId must be a valid MongoDB ObjectId"),

      eventDate: z
        .string()
        .refine((val) => val.match(/^\d{4}-\d{2}-\d{2}/), "Invalid date format, use YYYY-MM-DD")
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

      slotCode: z.string().min(1, "slotCode is required"),

      expectedGuests: z.number().positive("expectedGuests must be a positive number"),

      occasionType: z.string().optional(),

      packageId: z
        .string()
        .refine((val) => Types.ObjectId.isValid(val), "packageId must be a valid MongoDB ObjectId"),

      addOnSelections: z
        .array(
          z.object({
            addOnId: z
              .string()
              .refine(
                (val) => Types.ObjectId.isValid(val),
                "addOnId must be a valid MongoDB ObjectId"
              ),
            quantity: z.number().positive("quantity must be a positive number"),
          })
        )
        .optional()
        .default([]),

      specialRequests: z.string().optional(),

      internalNotes: z.string().optional(),
    })
    .strict(),
});

export type CreateBookingRequest = z.infer<typeof createBookingSchema>;
