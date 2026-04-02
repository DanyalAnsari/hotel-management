import { z } from "zod";
import { Types } from "mongoose";

export const createPaymentSchema = z.object({
  params: z.object({
    bookingId: z
      .string()
      .refine((val) => Types.ObjectId.isValid(val), "bookingId must be a valid MongoDB ObjectId"),
  }),

  body: z
    .object({
      type: z.enum(["ADVANCE", "FINAL", "REFUND"], {
        error: () => ({ message: "type must be ADVANCE, FINAL, or REFUND" }),
      }),

      method: z.enum(["UPI", "CASH", "CARD", "NEFT", "CHEQUE"], {
        error: () => ({ message: "method must be UPI, CASH, CARD, NEFT, or CHEQUE" }),
      }),

      amount: z.number().positive("amount must be a positive number"),

      paymentDate: z
        .string()
        .refine((val) => val.match(/^\d{4}-\d{2}-\d{2}T/), "Invalid ISO datetime format")
        .transform((val) => new Date(val))
        .refine((d) => d <= new Date(), "paymentDate cannot be in the future"),

      referenceNumber: z.string().optional(),

      gateway: z
        .object({
          provider: z.string().optional(),
          transactionId: z.string().optional(),
          upi: z
            .object({
              vpa: z.string().optional(),
              utr: z.string().optional(),
            })
            .optional(),
        })
        .optional(),
    })
    .strict(),
});

export type CreatePaymentRequest = z.infer<typeof createPaymentSchema>;
