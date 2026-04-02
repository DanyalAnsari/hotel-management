import { Request, Response } from "express";
import { validateAsync } from "@/shared/validations";
import {
  revenueReportQuerySchema,
  gstReportQuerySchema,
  paymentReportQuerySchema,
  cancellationReportQuerySchema,
} from "@/shared/validations/schemas/report.schema";
import {
  getRevenueReport,
  getGstReport,
  getPaymentReport,
  getCancellationReport,
} from "@/services/report.service";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { z } from "zod";

// ============================================================================
// K1 — GET /api/reports/revenue
// ============================================================================
const revenueSchema = z.object({
  query: revenueReportQuerySchema,
});

export const getRevenueReportHandler = async (req: Request, res: Response) => {
  const { query } = await validateAsync(revenueSchema, req);
  const result = await getRevenueReport(query);
  return ResponseFormatter.success(res, "Revenue report generated", result);
};

// ============================================================================
// K2 — GET /api/reports/gst
// ============================================================================
const gstSchema = z.object({
  query: gstReportQuerySchema,
});

export const getGstReportHandler = async (req: Request, res: Response) => {
  const { query } = await validateAsync(gstSchema, req);
  const result = await getGstReport(query);
  return ResponseFormatter.success(res, "GST report generated", result);
};

// ============================================================================
// K3 — GET /api/reports/payments
// ============================================================================
const paymentSchema = z.object({
  query: paymentReportQuerySchema,
});

export const getPaymentReportHandler = async (req: Request, res: Response) => {
  const { query } = await validateAsync(paymentSchema, req);
  const result = await getPaymentReport(query);
  return ResponseFormatter.success(res, "Payment report generated", result);
};

// ============================================================================
// K4 — GET /api/reports/cancellations
// ============================================================================
const cancellationSchema = z.object({
  query: cancellationReportQuerySchema,
});

export const getCancellationReportHandler = async (req: Request, res: Response) => {
  const { query } = await validateAsync(cancellationSchema, req);
  const result = await getCancellationReport(query);
  return ResponseFormatter.success(res, "Cancellation report generated", result);
};
