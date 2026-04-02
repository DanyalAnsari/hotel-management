import { Schema, model, Types } from "mongoose";

// ---------------------------------------------------------------------------
// Add-Ons
// ---------------------------------------------------------------------------

export interface IAddOn {
  _id: Types.ObjectId;
  code: string;
  name: string;
  description?: string;

  category?: string; // ENTERTAINMENT | DECOR | PHOTOGRAPHY | OTHER
  unitType?: string; // PACKAGE | HOUR | UNIT
  defaultUnitPrice?: Types.Decimal128;
  gstRate?: number;

  hallIds?: Types.ObjectId[];
  isActive: boolean;

  // Audit (auto-managed by timestamps)
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
}

const addOnSchema = new Schema<IAddOn>(
  {
    code: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String },

    category: { type: String },
    unitType: { type: String },
    defaultUnitPrice: { type: Schema.Types.Decimal128 },
    gstRate: { type: Number },

    hallIds: [{ type: Schema.Types.ObjectId, ref: "Hall" }],
    isActive: { type: Boolean, default: true },

    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    collection: "add_ons",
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

addOnSchema.index({ category: 1, isActive: 1 });
addOnSchema.index({ code: 1 }, { unique: true });

// ── Model ───────────────────────────────────────────────────────────────────

export const AddOnModel = model<IAddOn>("AddOn", addOnSchema);
