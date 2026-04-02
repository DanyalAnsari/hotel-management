import { z } from "zod";
import { Types } from "mongoose";

export const generateInvoiceSchema = z.object({
  params: z.object({
    bookingId: z
      .string()
      .refine((val) => Types.ObjectId.isValid(val), "bookingId must be a valid MongoDB ObjectId"),
  }),

  query: z
    .object({
      regenerate: z
        .enum(["true", "false"])
        .optional()
        .transform((val) => val === "true"),
    })
    .optional(),
});

export type GenerateInvoiceRequest = z.infer<typeof generateInvoiceSchema>;
