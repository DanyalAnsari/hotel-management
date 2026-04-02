import { BookingModel } from "@/models/bookings/bookings.model";
import {
  TRevenueReportQuery,
  TGstReportQuery,
  TPaymentReportQuery,
  TCancellationReportQuery,
} from "@/shared/validations/schemas/report.schema";

// ═══════════════════════════════════════════════════════════════════════════════
// K1 — Revenue Report
// ═══════════════════════════════════════════════════════════════════════════════

export async function getRevenueReport(query: TRevenueReportQuery) {
  const { from, to, groupBy } = query;
  const fromDate = new Date(from);
  fromDate.setHours(0, 0, 0, 0);
  const toDate = new Date(to);
  toDate.setHours(23, 59, 59, 999);

  let dateFormat: string;
  switch (groupBy) {
    case "month":
      dateFormat = "%Y-%m";
      break;
    case "year":
      dateFormat = "%Y";
      break;
    default:
      dateFormat = "%Y-%m-%d";
  }

  const pipeline = [
    {
      $match: {
        eventDate: { $gte: fromDate, $lte: toDate },
        status: { $in: ["CONFIRMED", "COMPLETED"] },
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: dateFormat, date: "$eventDate" } },
        totalRevenue: { $sum: { $toDouble: "$pricing.grandTotal" } },
        totalBookings: { $sum: 1 },
        averageRevenue: { $avg: { $toDouble: "$pricing.grandTotal" } },
      },
    },
    { $sort: { _id: 1 as const } },
  ];

  const data = await BookingModel.aggregate(pipeline);

  // Calculate totals
  const summary = data.reduce(
    (acc, curr) => ({
      totalRevenue: acc.totalRevenue + curr.totalRevenue,
      totalBookings: acc.totalBookings + curr.totalBookings,
    }),
    { totalRevenue: 0, totalBookings: 0 }
  );

  return {
    period: { from: fromDate, to: toDate, groupBy },
    summary,
    data,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// K2 — GST Report
// ═══════════════════════════════════════════════════════════════════════════════

export async function getGstReport(query: TGstReportQuery) {
  const { from, to } = query;
  const fromDate = new Date(from);
  fromDate.setHours(0, 0, 0, 0);
  const toDate = new Date(to);
  toDate.setHours(23, 59, 59, 999);

  // Match based on invoice date, as GST liability arises on invoicing
  const pipeline = [
    {
      $match: {
        "invoice.invoiceDate": { $gte: fromDate, $lte: toDate },
        status: { $in: ["CONFIRMED", "COMPLETED"] },
      },
    },
    {
      $project: {
        invoiceNumber: "$invoice.invoiceNumber",
        invoiceDate: "$invoice.invoiceDate",
        customerName: "$customerSnapshot.fullName",
        gstin: "$customerSnapshot.gstin", // Assuming we might store customer GSTIN in snapshot later, currently partial
        taxableAmount: { $toDouble: "$pricing.taxableAmount" },
        cgstAmount: { $toDouble: "$pricing.gst.cgstAmount" },
        sgstAmount: { $toDouble: "$pricing.gst.sgstAmount" },
        igstAmount: { $toDouble: "$pricing.gst.igstAmount" },
        totalGstAmount: { $toDouble: "$pricing.gst.totalGstAmount" },
        grandTotal: { $toDouble: "$pricing.grandTotal" },
      },
    },
    { $sort: { invoiceDate: 1 as const } },
  ];

  const data = await BookingModel.aggregate(pipeline);

  const summary = data.reduce(
    (acc, curr) => ({
      totalTaxable: acc.totalTaxable + curr.taxableAmount,
      totalCGST: acc.totalCGST + curr.cgstAmount,
      totalSGST: acc.totalSGST + curr.sgstAmount,
      totalIGST: acc.totalIGST + curr.igstAmount,
      totalGST: acc.totalGST + curr.totalGstAmount,
      totalAmount: acc.totalAmount + curr.grandTotal,
    }),
    {
      totalTaxable: 0,
      totalCGST: 0,
      totalSGST: 0,
      totalIGST: 0,
      totalGST: 0,
      totalAmount: 0,
    }
  );

  return {
    period: { from: fromDate, to: toDate },
    summary,
    invoices: data,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// K3 — Payments Report
// ═══════════════════════════════════════════════════════════════════════════════

export async function getPaymentReport(query: TPaymentReportQuery) {
  const { from, to, method } = query;
  const fromDate = new Date(from);
  fromDate.setHours(0, 0, 0, 0);
  const toDate = new Date(to);
  toDate.setHours(23, 59, 59, 999);

  const pipeline: any[] = [
    { $unwind: "$payments" },
    {
      $match: {
        "payments.paymentDate": { $gte: fromDate, $lte: toDate },
      },
    },
  ];

  if (method) {
    pipeline.push({ $match: { "payments.method": method } });
  }

  pipeline.push({
    $project: {
      bookingNumber: 1,
      paymentDate: "$payments.paymentDate",
      type: "$payments.type",
      method: "$payments.method",
      amount: { $toDouble: "$payments.amount" },
      referenceNumber: "$payments.referenceNumber",
      collectedBy: "$payments.collectedBy", // ID
    },
  });

  pipeline.push({ $sort: { paymentDate: -1 as const } });

  const data = await BookingModel.aggregate(pipeline);

  const summary = data.reduce(
    (acc, curr) => {
      if (curr.type === "REFUND") {
        acc.totalRefunded += curr.amount;
      } else {
        acc.totalCollected += curr.amount;
      }
      return acc;
    },
    { totalCollected: 0, totalRefunded: 0 }
  );

  return {
    period: { from: fromDate, to: toDate },
    filters: { method },
    summary: {
      ...summary,
      netCollection: summary.totalCollected - summary.totalRefunded,
    },
    transactions: data,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// K4 — Cancellations Report
// ═══════════════════════════════════════════════════════════════════════════════

export async function getCancellationReport(query: TCancellationReportQuery) {
  const { from, to } = query;
  const fromDate = new Date(from);
  fromDate.setHours(0, 0, 0, 0);
  const toDate = new Date(to);
  toDate.setHours(23, 59, 59, 999);

  // Match cancelled bookings updated (cancelled) within range
  const pipeline = [
    {
      $match: {
        status: "CANCELLED",
        updatedAt: { $gte: fromDate, $lte: toDate },
        "cancellation.reason": { $exists: true }, // Ensure it's a real cancellation
      },
    },
    {
      $project: {
        bookingNumber: 1,
        cancelledAt: "$updatedAt",
        eventDate: 1,
        reason: "$cancellation.reason",
        refundAmount: { $toDouble: "$cancellation.refundAmount" },
        refundPercent: "$cancellation.refundPercent",
        policyApplied: "$cancellation.policyApplied",
        cancelledBy: "$cancellation.cancelledBy", // ID
      },
    },
    { $sort: { cancelledAt: -1 as const } },
  ];

  const data = await BookingModel.aggregate(pipeline);

  const totalRefunds = data.reduce((sum, curr) => sum + curr.refundAmount, 0);

  return {
    period: { from: fromDate, to: toDate },
    summary: {
      totalCancellations: data.length,
      totalRefundProcessed: totalRefunds,
    },
    cancellations: data,
  };
}
