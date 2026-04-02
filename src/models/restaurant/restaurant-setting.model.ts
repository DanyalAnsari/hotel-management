import { Schema, model, Types, HydratedDocument } from "mongoose";

export interface IRestaurantAddress {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
}

export interface IRestaurantContact {
  phone: string;
  email: string;
  website?: string;
}

export interface IRestaurantGST {
  defaultRate: number; // e.g., 18 for 18%
}

export interface IBookingSettings {
  advanceRequiredPercent: number; // e.g. 50%
  holdDurationMinutes: number; // e.g. 48 hours = 2880 mins
  menuLockDaysBeforeEvent: number; // e.g. 7 days
}

export interface IPaymentOptions {
  bankDetails?: string;
  upiId?: string;
}

export interface IRestaurantSettings {
  _id: string; // explicitly "singleton"
  name: string;
  legalName: string;
  gstin?: string;

  address: IRestaurantAddress;
  contact: IRestaurantContact;
  gst: IRestaurantGST;

  bookingSettings: IBookingSettings;
  paymentOptions?: IPaymentOptions;

  // Audit (updatedAt auto-managed by timestamps)
  updatedBy?: Types.ObjectId;
}

const restaurantSettingsSchema = new Schema<IRestaurantSettings>(
  {
    _id: { type: String, default: "singleton" },
    name: { type: String, required: true },
    legalName: { type: String, required: true },
    gstin: { type: String },

    address: {
      line1: { type: String, required: true },
      line2: { type: String },
      city: { type: String, required: true },
      state: { type: String, required: true },
      pincode: { type: String, required: true },
    },

    contact: {
      phone: { type: String, required: true },
      email: { type: String, required: true },
      website: { type: String },
    },

    gst: {
      defaultRate: { type: Number, required: true, default: 18 },
    },

    bookingSettings: {
      advanceRequiredPercent: { type: Number, required: true, default: 50 },
      holdDurationMinutes: { type: Number, required: true, default: 2880 }, // 48h
      menuLockDaysBeforeEvent: { type: Number, required: true, default: 7 },
    },

    paymentOptions: {
      bankDetails: { type: String },
      upiId: { type: String },
    },

    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: { createdAt: false, updatedAt: true },
    strict: true,
    strictQuery: true,
    collection: "restaurant_settings",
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

export type RestaurantSettingsDocument = HydratedDocument<IRestaurantSettings>;

export const RestaurantSettingsModel = model<IRestaurantSettings>(
  "RestaurantSettings",
  restaurantSettingsSchema
);
