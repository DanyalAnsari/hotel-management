import { Schema, model, Types } from "mongoose";

/** Lightweight snapshot of customer info captured at enquiry time. */
export interface IEnquiryCustomerSnapshot {
  fullName?: string;
  phone?: string;
}

/** Follow-up contact record. */
export interface IEnquiryFollowUp {
  _id?: Types.ObjectId;
  contactedAt: Date;
  contactedBy: Types.ObjectId;
  method: "PHONE" | "WHATSAPP" | "EMAIL";
  outcome: "NO_ANSWER" | "INTERESTED" | "NOT_INTERESTED" | "CALLBACK";
  notes?: string;
}

export interface IEnquiry {
  customerId?: Types.ObjectId;
  customerSnapshot?: IEnquiryCustomerSnapshot;

  hallId?: Types.ObjectId;
  eventDate?: Date;
  slotCode?: string;

  expectedGuests?: number;
  occasionType?: string; // WEDDING | BIRTHDAY | CORPORATE | OTHER
  preferredPackageId?: Types.ObjectId;
  notes?: string;

  source?: string;
  status?: string; // OPEN | FOLLOW_UP | CONVERTED | DROPPED
  convertedBookingId?: Types.ObjectId | null;

  followUps?: IEnquiryFollowUp[];

  // Audit
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
}

const enquiryCustomerSnapshotSchema = new Schema<IEnquiryCustomerSnapshot>(
  {
    fullName: { type: String },
    phone: { type: String },
  },
  { _id: false }
);

const enquiryFollowUpSchema = new Schema<IEnquiryFollowUp>(
  {
    contactedAt: { type: Date, required: true },
    contactedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    method: { type: String, enum: ["PHONE", "WHATSAPP", "EMAIL"], required: true },
    outcome: {
      type: String,
      enum: ["NO_ANSWER", "INTERESTED", "NOT_INTERESTED", "CALLBACK"],
      required: true,
    },
    notes: { type: String },
  },
  { _id: true }
);

const enquirySchema = new Schema<IEnquiry>(
  {
    customerId: { type: Schema.Types.ObjectId, ref: "Customer" },
    customerSnapshot: { type: enquiryCustomerSnapshotSchema },

    hallId: { type: Schema.Types.ObjectId, ref: "Hall" },
    eventDate: { type: Date },
    slotCode: { type: String },

    expectedGuests: { type: Number },
    occasionType: { type: String },
    preferredPackageId: { type: Schema.Types.ObjectId, ref: "Package" },
    notes: { type: String },

    source: { type: String, enum: ["WALK_IN", "PHONE", "WHATSAPP", "WEBSITE", "OTHER"] },
    status: {
      type: String,
      enum: ["OPEN", "FOLLOW_UP", "CONVERTED", "DROPPED"],
      default: "OPEN",
    },
    convertedBookingId: { type: Schema.Types.ObjectId, ref: "Booking", default: null },

    followUps: { type: [enquiryFollowUpSchema], default: [] },

    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    collection: "enquiries",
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

// ── Indexes ─────────────────────────────────────────────────────────────────

// enquirySchema.index({ eventDate: 1, status: 1 });
// enquirySchema.index({ createdAt: -1 });
// enquirySchema.index({ "customerSnapshot.phone": 1, createdAt: -1 });

// ── Model ───────────────────────────────────────────────────────────────────

export const EnquiryModel = model<IEnquiry>("Enquiry", enquirySchema);
