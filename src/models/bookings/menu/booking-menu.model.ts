import { Schema, Types } from "mongoose";

// ── Menu Selection ─────────────────────────────────────────────────────

/** A single menu item selected for the booking. */
export interface IBookingMenuItem {
  itemId: Types.ObjectId;
  code?: string;
  name?: string;
  courseType?: string;
  vegType?: string;
  includedInPackage?: boolean;
  isExtraItem?: boolean;
  extraChargePerPlate?: Types.Decimal128;
}

/** Counts keyed by course type (e.g. STARTER: 4). */
export interface ICourseCounts {
  [courseType: string]: number;
}

/** Summary of menu selection tallies and extra charges. */
export interface IMenuSelectionSummary {
  includedCounts?: ICourseCounts;
  extraCounts?: ICourseCounts;
  extraChargeTotalPerPlate?: Types.Decimal128;
  extraChargeTotalForGuestCount?: Types.Decimal128;
}

/** Full menu selection block embedded in a booking. */
export interface IMenuSelection {
  status?: string; // DRAFT | FINALIZED | LOCKED
  lockedAt?: Date;
  notes?: string;
  items?: IBookingMenuItem[];
  summary?: IMenuSelectionSummary;
}

export const bookingMenuItemSchema = new Schema<IBookingMenuItem>(
  {
    itemId: { type: Schema.Types.ObjectId, ref: "MenuItem", required: true },
    code: { type: String },
    name: { type: String },
    courseType: { type: String },
    vegType: { type: String },
    includedInPackage: { type: Boolean },
    isExtraItem: { type: Boolean },
    extraChargePerPlate: { type: Schema.Types.Decimal128 },
  },
  { _id: false }
);

export const menuSelectionSummarySchema = new Schema<IMenuSelectionSummary>(
  {
    includedCounts: { type: Map, of: Number },
    extraCounts: { type: Map, of: Number },
    extraChargeTotalPerPlate: { type: Schema.Types.Decimal128 },
    extraChargeTotalForGuestCount: { type: Schema.Types.Decimal128 },
  },
  { _id: false }
);

export const menuSelectionSchema = new Schema<IMenuSelection>(
  {
    status: { type: String },
    lockedAt: { type: Date },
    notes: { type: String },
    items: { type: [bookingMenuItemSchema], default: [] },
    summary: { type: menuSelectionSummarySchema },
  },
  { _id: false }
);
