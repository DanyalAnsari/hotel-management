import { Router } from "express";
import {
  getRevenueReportHandler,
  getGstReportHandler,
  getPaymentReportHandler,
  getCancellationReportHandler,
} from "@/controllers/dashboard/report.controller";

const router = Router();

// K1 — Revenue Report
router.get("/revenue", getRevenueReportHandler);

// K2 — GST Report
router.get("/gst", getGstReportHandler);

// K3 — Payments Report
router.get("/payments", getPaymentReportHandler);

// K4 — Cancellations Report
router.get("/cancellations", getCancellationReportHandler);

export default router;
