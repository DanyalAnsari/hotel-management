import { Schema, model, Types, HydratedDocument } from "mongoose";

/** A single phone entry for a customer. */
export interface ICustomerPhone {
  type?: string; // 'mobile' | 'landline' | 'office' | 'whatsapp'
  countryCode?: string; // '+91'
  number: string;
  primary?: boolean;
}

/** Postal / physical address. */
export interface ICustomerAddress {
  line1?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

// ── Main interface ──────────────────────────────────────────────────────────

export interface ICustomer {
  fullName: string;
  phones: ICustomerPhone[];
  email: string;
  address?: ICustomerAddress;
  source?: string; // WALK_IN | PHONE | WHATSAPP | WEBSITE | OTHER

  // Audit
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
}

// ── Sub-schemas ─────────────────────────────────────────────────────────────

const customerPhoneSchema = new Schema<ICustomerPhone>(
  {
    type: { type: String },
    countryCode: { type: String },
    number: { type: String, required: true },
    primary: { type: Boolean },
  },
  { _id: false }
);

const customerAddressSchema = new Schema<ICustomerAddress>(
  {
    line1: { type: String },
    city: { type: String },
    state: { type: String },
    pincode: { type: String },
  },
  { _id: false }
);

// ── Main schema ─────────────────────────────────────────────────────────────

export type CustomerDocument = HydratedDocument<ICustomer>;

const customerSchema = new Schema<ICustomer>(
  {
    fullName: { type: String, required: true },
    phones: { type: [customerPhoneSchema], default: [] },
    email: { type: String },
    address: { type: customerAddressSchema },
    source: { type: String },

    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
    strict: true,
    strictQuery: true,
    collection: "customers",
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

customerSchema.index({ "phones.number": 1 });
customerSchema.index({ email: 1 }, { sparse: true });
customerSchema.index({ fullName: 1 });

export const CustomerModel = model<ICustomer>("Customer", customerSchema);
