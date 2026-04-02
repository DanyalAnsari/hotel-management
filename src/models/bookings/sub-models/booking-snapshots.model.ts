import { Schema, Types } from "mongoose";

/** Snapshot of customer info captured at booking time. */
export interface IBookingCustomerSnapshot {
  fullName?: string;
  phone?: string;
  email?: string;
}

/** Snapshot of hall info captured at booking time. */
export interface IBookingHallSnapshot {
  name?: string;
}

/** Snapshot of the selected package at booking time. */
export interface IBookingPackage {
  packageId: Types.ObjectId;
  code?: string;
  name?: string;
  pricingType?: string;
  perPlatePrice?: Types.Decimal128 | null;
  minGuests?: number;
  gstRate?: number;
}

/** A single add-on line item within the booking. */
export interface IBookingAddOn {
  addOnId: Types.ObjectId;
  code?: string;
  name?: string;
  quantity?: number;
  unitPrice?: Types.Decimal128;
  totalPrice?: Types.Decimal128;
}

export const bookingCustomerSnapshotSchema = new Schema<IBookingCustomerSnapshot>(
  {
    fullName: { type: String },
    phone: { type: String },
    email: { type: String },
  },
  { _id: false }
);

export const bookingHallSnapshotSchema = new Schema<IBookingHallSnapshot>(
  {
    name: { type: String },
  },
  { _id: false }
);

export const bookingPackageSchema = new Schema<IBookingPackage>(
  {
    packageId: { type: Schema.Types.ObjectId, ref: "Package", required: true },
    code: { type: String },
    name: { type: String },
    pricingType: { type: String },
    perPlatePrice: { type: Schema.Types.Decimal128 },
    minGuests: { type: Number },
    gstRate: { type: Number },
  },
  { _id: false }
);

export const bookingAddOnSchema = new Schema<IBookingAddOn>(
  {
    addOnId: { type: Schema.Types.ObjectId, ref: "AddOn", required: true },
    code: { type: String },
    name: { type: String },
    quantity: { type: Number },
    unitPrice: { type: Schema.Types.Decimal128 },
    totalPrice: { type: Schema.Types.Decimal128 },
  },
  { _id: false }
);
