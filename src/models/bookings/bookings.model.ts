import { Schema, model, Types } from "mongoose";
import {
  bookingAddOnSchema,
  bookingCustomerSnapshotSchema,
  bookingHallSnapshotSchema,
  bookingPackageSchema,
  IBookingAddOn,
  IBookingCustomerSnapshot,
  IBookingHallSnapshot,
  IBookingPackage,
} from "./sub-models/booking-snapshots.model";
import { IMenuSelection, menuSelectionSchema } from "./menu/booking-menu.model";
import {
  bookingPaymentSchema,
  bookingPricingSchema,
  IBookingPayment,
  IBookingPricing,
  IPaymentSummary,
  paymentSummarySchema,
} from "./payment/booking-payment.model";
import { bookingInvoiceSchema, IBookingInvoice } from "./payment/booking-invoice.model";
import {
  bookingCancellationSchema,
  IBookingCancellation,
} from "./sub-models/booking-cancellation.model";

// ---------------------------------------------------------------------------
// Bookings
// ---------------------------------------------------------------------------

// ── Main interface ──────────────────────────────────────────────────────────

export interface IBooking {
  _id: Types.ObjectId;
  bookingNumber: string;

  enquiryId?: Types.ObjectId;
  customerId: Types.ObjectId;

  customerSnapshot?: IBookingCustomerSnapshot;

  hallId: Types.ObjectId;
  hallSnapshot?: IBookingHallSnapshot;

  eventDate: Date;
  slotCode: string;
  expectedGuests?: number;
  finalGuestCount?: number | null;
  occasionType?: string;
  specialRequests?: string;

  status: string; // DRAFT | PENDING_ADVANCE | CONFIRMED | COMPLETED | CANCELLED | BLOCKED
  statusHistory?: {
    from: string | null;
    to: "PENDING_ADVANCE";
    changedAt: Date;
    changedBy: Types.ObjectId;
    note: "Booking created";
  }[];

  package?: IBookingPackage;
  addOns?: IBookingAddOn[];
  menuSelection?: IMenuSelection;
  pricing?: IBookingPricing;
  paymentSummary?: IPaymentSummary;
  payments?: IBookingPayment[];
  invoice?: IBookingInvoice;
  cancellation?: IBookingCancellation;

  // Audit (auto-managed by timestamps)
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
}

// ── Main schema ─────────────────────────────────────────────────────────────

const bookingSchema = new Schema<IBooking>(
  {
    bookingNumber: { type: String, required: true },

    // User Data
    enquiryId: { type: Schema.Types.ObjectId, ref: "Enquiry" },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", default: null },
    customerSnapshot: { type: bookingCustomerSnapshotSchema },

    // Hall Data
    hallId: { type: Schema.Types.ObjectId, ref: "Hall", required: true },
    hallSnapshot: { type: bookingHallSnapshotSchema },

    eventDate: { type: Date, required: true },
    slotCode: { type: String, required: true },
    expectedGuests: { type: Number },
    finalGuestCount: { type: Number, default: null },
    occasionType: { type: String },

    status: { type: String, required: true },

    package: { type: bookingPackageSchema },
    addOns: { type: [bookingAddOnSchema], default: [] },
    menuSelection: { type: menuSelectionSchema },
    pricing: { type: bookingPricingSchema },
    paymentSummary: { type: paymentSummarySchema },
    payments: { type: [bookingPaymentSchema], default: [] },
    invoice: { type: bookingInvoiceSchema },
    cancellation: { type: bookingCancellationSchema },

    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    collection: "bookings",
    timestamps: true,
    strict: true,
    strictQuery: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

// Prevent double-booking for active (CONFIRMED / BLOCKED) slots
bookingSchema.index(
  { hallId: 1, eventDate: 1, slotCode: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ["CONFIRMED", "BLOCKED"] } },
  }
);

// Availability & calendar
bookingSchema.index({ eventDate: 1, status: 1, hallId: 1, slotCode: 1 });

// Customer history
bookingSchema.index({ customerId: 1, eventDate: -1 });

// Upcoming confirmed bookings
bookingSchema.index({ status: 1, eventDate: 1 });

// Payment search
bookingSchema.index({ "payments.gateway.transactionId": 1 });
bookingSchema.index({ "payments.gateway.upi.utr": 1 });
bookingSchema.index({ "payments.paymentDate": 1 });

// GST / reporting
bookingSchema.index({ "invoice.invoiceDate": 1, status: 1 });

// ── Model ───────────────────────────────────────────────────────────────────

export const BookingModel = model<IBooking>("Booking", bookingSchema);
