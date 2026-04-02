import { UserRole } from "@/types";
import { Schema, model, Types, HydratedDocument } from "mongoose";

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

/**
 * Represents an internal user (admin, manager, sales staff, etc.)
 * who can log in to the restaurant management system.
 */

export interface IUser {
  fullName: string;
  email: string;
  username?: string;
  phone?: string;

  // Auth
  password: string;
  isActive: boolean;

  // Authorization
  roles: UserRole[];
  lastLoginAt?: Date;

  // Audit
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
}

export type UserDocument = HydratedDocument<IUser>;

const userSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, lowercase: true, trim: true, unique: true, index: true },
    username: { type: String, unique: true, index: true },
    phone: { type: String },
    fullName: { type: String, required: true },

    password: { type: String, required: true },
    isActive: { type: Boolean, default: true },

    roles: { type: [String], default: [] },

    lastLoginAt: { type: Date },

    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
    strict: true,
    strictQuery: true,
    collection: "users",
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

export const User = model<IUser>("User", userSchema);
