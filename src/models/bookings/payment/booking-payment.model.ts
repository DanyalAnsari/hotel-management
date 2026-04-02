// ── Pricing ─────────────────────────────────────────────────────────────────

import { Schema, Types } from "mongoose";

/** GST breakdown. */
export interface IGstBreakdown {
  rate?: number;
  cgstRate?: number;
  sgstRate?: number;
  cgstAmount?: Types.Decimal128;
  sgstAmount?: Types.Decimal128;
  igstAmount?: Types.Decimal128;
  totalGstAmount?: Types.Decimal128;
}

/** Pricing snapshot for the entire booking. */
export interface IBookingPricing {
  currency?: string;
  guestCountForBilling?: number;
  baseAmount?: Types.Decimal128;
  discountAmount?: Types.Decimal128;
  taxableAmount?: Types.Decimal128;
  gst?: IGstBreakdown;
  grandTotal?: Types.Decimal128;
  amountRounded?: Types.Decimal128;
}

// ── Payment Summary ─────────────────────────────────────────────────────────

export interface IPaymentSummary {
  totalPaid?: Types.Decimal128;
  totalRefunded?: Types.Decimal128;
  balanceDue?: Types.Decimal128;
}

// ── Individual Payment ──────────────────────────────────────────────────────

/** UPI-specific gateway details. */
export interface IPaymentUpi {
  vpa?: string;
  utr?: string;
}

/** Payment gateway / instrument details. */
export interface IPaymentGateway {
  provider?: string;
  transactionId?: string;
  upi?: IPaymentUpi;
}

/** A single payment or refund entry. */
export interface IBookingPayment {
  paymentId: Types.ObjectId;
  type?: string; // ADVANCE | FINAL | REFUND
  method?: string; // UPI | CASH | CARD | NEFT | CHEQUE
  status?: string; // SUCCESS | PENDING | FAILED | REFUNDED
  amount?: Types.Decimal128;
  paymentDate?: Date;
  gateway?: IPaymentGateway;
  referenceNumber?: string;
  createdAt?: Date;
  createdBy?: Types.ObjectId;
}

export const gstBreakdownSchema = new Schema<IGstBreakdown>(
  {
    rate: { type: Number },
    cgstRate: { type: Number },
    sgstRate: { type: Number },
    cgstAmount: { type: Schema.Types.Decimal128 },
    sgstAmount: { type: Schema.Types.Decimal128 },
    igstAmount: { type: Schema.Types.Decimal128 },
    totalGstAmount: { type: Schema.Types.Decimal128 },
  },
  { _id: false }
);

export const bookingPricingSchema = new Schema<IBookingPricing>(
  {
    currency: { type: String },
    guestCountForBilling: { type: Number },
    baseAmount: { type: Schema.Types.Decimal128 },
    discountAmount: { type: Schema.Types.Decimal128 },
    taxableAmount: { type: Schema.Types.Decimal128 },
    gst: { type: gstBreakdownSchema },
    grandTotal: { type: Schema.Types.Decimal128 },
    amountRounded: { type: Schema.Types.Decimal128 },
  },
  { _id: false }
);

export const paymentSummarySchema = new Schema<IPaymentSummary>(
  {
    totalPaid: { type: Schema.Types.Decimal128 },
    totalRefunded: { type: Schema.Types.Decimal128 },
    balanceDue: { type: Schema.Types.Decimal128 },
  },
  { _id: false }
);

const paymentUpiSchema = new Schema<IPaymentUpi>(
  {
    vpa: { type: String },
    utr: { type: String },
  },
  { _id: false }
);

const paymentGatewaySchema = new Schema<IPaymentGateway>(
  {
    provider: { type: String },
    transactionId: { type: String },
    upi: { type: paymentUpiSchema },
  },
  { _id: false }
);

export const bookingPaymentSchema = new Schema<IBookingPayment>(
  {
    paymentId: { type: Schema.Types.ObjectId, required: true },
    type: { type: String },
    method: { type: String },
    status: { type: String },
    amount: { type: Schema.Types.Decimal128 },
    paymentDate: { type: Date },
    gateway: { type: paymentGatewaySchema },
    referenceNumber: { type: String },
    createdAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { _id: false }
);
