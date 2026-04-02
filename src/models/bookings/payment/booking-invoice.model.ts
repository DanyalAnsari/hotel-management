import { Schema, Types } from "mongoose";

// ── Invoice ─────────────────────────────────────────────────────────────────

export interface IInvoiceRestaurant {
  legalName?: string;
  gstin?: string;
  address?: string;
}

export interface IInvoiceCustomer {
  name?: string;
  address?: string;
  gstin?: string | null;
}

/** GST portion shown on the invoice (subset of full breakdown). */
export interface IInvoiceGst {
  rate?: number;
  cgstAmount?: Types.Decimal128;
  sgstAmount?: Types.Decimal128;
  igstAmount?: Types.Decimal128;
}

export interface IInvoiceTotals {
  taxableAmount?: Types.Decimal128;
  gstAmount?: Types.Decimal128;
  grandTotal?: Types.Decimal128;
  amountInWords?: string;
}

export interface IBookingInvoice {
  invoiceNumber?: string;
  invoiceDate?: Date;
  placeOfSupplyStateCode?: string;
  restaurant?: IInvoiceRestaurant;
  customer?: IInvoiceCustomer;
  gst?: IInvoiceGst;
  totals?: IInvoiceTotals;
}

export const invoiceRestaurantSchema = new Schema<IInvoiceRestaurant>(
  {
    legalName: { type: String },
    gstin: { type: String },
    address: { type: String },
  },
  { _id: false }
);

export const invoiceCustomerSchema = new Schema<IInvoiceCustomer>(
  {
    name: { type: String },
    address: { type: String },
    gstin: { type: String, default: null },
  },
  { _id: false }
);

export const invoiceGstSchema = new Schema<IInvoiceGst>(
  {
    rate: { type: Number },
    cgstAmount: { type: Schema.Types.Decimal128 },
    sgstAmount: { type: Schema.Types.Decimal128 },
    igstAmount: { type: Schema.Types.Decimal128 },
  },
  { _id: false }
);

export const invoiceTotalsSchema = new Schema<IInvoiceTotals>(
  {
    taxableAmount: { type: Schema.Types.Decimal128 },
    gstAmount: { type: Schema.Types.Decimal128 },
    grandTotal: { type: Schema.Types.Decimal128 },
    amountInWords: { type: String },
  },
  { _id: false }
);

export const bookingInvoiceSchema = new Schema<IBookingInvoice>(
  {
    invoiceNumber: { type: String },
    invoiceDate: { type: Date },
    placeOfSupplyStateCode: { type: String },
    restaurant: { type: invoiceRestaurantSchema },
    customer: { type: invoiceCustomerSchema },
    gst: { type: invoiceGstSchema },
    totals: { type: invoiceTotalsSchema },
  },
  { _id: false }
);
