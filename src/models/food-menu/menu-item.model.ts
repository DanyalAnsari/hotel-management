import { Schema, model, Types } from "mongoose";

// ---------------------------------------------------------------------------
// Menu Items
// ---------------------------------------------------------------------------

export interface IMenuItem {
  code: string; // "ST_TANDOORI_PANEER"
  name: string;
  description?: string;
  courseType?: string; // STARTER | MAIN | DESSERT | BEVERAGE | OTHER
  cuisineType?: string; // e.g. NORTH_INDIAN
  vegType?: string; // VEG | NON_VEG | EGG | JAIN
  spiceLevel?: string;
  defaultPricePerPlate?: Types.Decimal128;

  tags?: string[];
  isActive: boolean;

  // Audit
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
}

const menuItemSchema = new Schema<IMenuItem>(
  {
    code: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String },
    courseType: { type: String },
    cuisineType: { type: String },
    vegType: { type: String },
    spiceLevel: { type: String },
    defaultPricePerPlate: { type: Schema.Types.Decimal128 },

    tags: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },

    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
    strict: true,
    strictQuery: true,
    collection: "menu_items",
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

menuItemSchema.index({ courseType: 1, isActive: 1 });
menuItemSchema.index({ vegType: 1, isActive: 1 });
menuItemSchema.index({ code: 1 }, { unique: true });

// ── Model ───────────────────────────────────────────────────────────────────

export const MenuItemModel = model<IMenuItem>("MenuItem", menuItemSchema);
