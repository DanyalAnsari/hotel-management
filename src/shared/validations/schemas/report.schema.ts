import { z } from "zod";

const dateSchema = z.string().refine((d) => !isNaN(Date.parse(d)), "Invalid date");

// ============================================================================
// Revenue Report
// ============================================================================
export const revenueReportQuerySchema = z.object({
  from: dateSchema,
  to: dateSchema,
  groupBy: z.enum(["day", "month", "year"]).default("day"),
});

export type TRevenueReportQuery = z.infer<typeof revenueReportQuerySchema>;

// ============================================================================
// GST Report
// ============================================================================
export const gstReportQuerySchema = z.object({
  from: dateSchema,
  to: dateSchema,
});

export type TGstReportQuery = z.infer<typeof gstReportQuerySchema>;

// ============================================================================
// Payments Report
// ============================================================================
export const paymentReportQuerySchema = z.object({
  from: dateSchema,
  to: dateSchema,
  method: z.enum(["UPI", "CASH", "CARD", "NEFT", "CHEQUE"]).optional(),
});

export type TPaymentReportQuery = z.infer<typeof paymentReportQuerySchema>;

// ============================================================================
// Cancellations Report
// ============================================================================
export const cancellationReportQuerySchema = z.object({
  from: dateSchema,
  to: dateSchema,
});

export type TCancellationReportQuery = z.infer<typeof cancellationReportQuerySchema>;
