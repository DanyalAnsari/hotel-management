import { Schema, model, Types } from "mongoose";

// ---------------------------------------------------------------------------
// Packages
// ---------------------------------------------------------------------------

// ── Sub-interfaces ──────────────────────────────────────────────────────────

/**
 * Defines how many items per course type are included in the package,
 * e.g. { STARTER: 4, MAIN: 4, DESSERT: 2, BEVERAGE: 1 }.
 */
export interface IIncludedCounts {
  [courseType: string]: number;
}

/**
 * Per-plate extra charge for each course type when extra items are added,
 * e.g. { STARTER: 80.00, MAIN: 100.00 }.
 */
export interface IExtraItemChargePerPlate {
  [courseType: string]: Types.Decimal128;
}

/** Rules governing menu selection within a package. */
export interface IMenuRules {
  includedCounts?: IIncludedCounts;
  vegOnly?: boolean;
  allowExtraItemsAtExtraCost?: boolean;
  extraItemChargePerPlate?: IExtraItemChargePerPlate;
  allowedItemIds?: Types.ObjectId[] | null;
  disallowedItemIds?: Types.ObjectId[];
}

// ── Main interface ──────────────────────────────────────────────────────────

export interface IPackage {
  _id: Types.ObjectId;
  code: string;
  name: string;
  description?: string;

  pricingType?: string; // PER_PLATE | FIXED
  perPlatePriceAdult?: Types.Decimal128 | null;
  perPlatePriceChild?: Types.Decimal128 | null;
  fixedPrice?: Types.Decimal128 | null;

  minGuests?: number;
  maxGuests?: number;
  hallIds?: Types.ObjectId[];
  includedAddOnIds?: Types.ObjectId[];

  gstRate?: number;

  menuRules?: IMenuRules;

  activeFrom?: Date;
  activeTo?: Date;
  isActive: boolean;

  // Audit (auto-managed by timestamps)
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
}

// ── Sub-schemas ─────────────────────────────────────────────────────────────

const menuRulesSchema = new Schema<IMenuRules>(
  {
    includedCounts: { type: Map, of: Number },
    vegOnly: { type: Boolean },
    allowExtraItemsAtExtraCost: { type: Boolean },
    extraItemChargePerPlate: { type: Map, of: Schema.Types.Decimal128 },
    allowedItemIds: {
      type: [{ type: Schema.Types.ObjectId, ref: "MenuItem" }],
      default: undefined, // keeps null semantics
    },
    disallowedItemIds: {
      type: [{ type: Schema.Types.ObjectId, ref: "MenuItem" }],
      default: [],
    },
  },
  { _id: false }
);

// ── Main schema ─────────────────────────────────────────────────────────────

const packageSchema = new Schema<IPackage>(
  {
    code: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String },

    pricingType: { type: String },
    perPlatePriceAdult: { type: Schema.Types.Decimal128 },
    perPlatePriceChild: { type: Schema.Types.Decimal128 },
    fixedPrice: { type: Schema.Types.Decimal128, default: null },

    minGuests: { type: Number },
    maxGuests: { type: Number },
    hallIds: [{ type: Schema.Types.ObjectId, ref: "Hall" }],
    includedAddOnIds: [{ type: Schema.Types.ObjectId, ref: "AddOn" }],

    gstRate: { type: Number },

    menuRules: { type: menuRulesSchema },

    activeFrom: { type: Date },
    activeTo: { type: Date },
    isActive: { type: Boolean, default: true },

    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    collection: "packages",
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

packageSchema.index({ hallIds: 1, isActive: 1 });
packageSchema.index({ activeFrom: 1, activeTo: 1 });
packageSchema.index({ code: 1 }, { unique: true });

// ── Model ───────────────────────────────────────────────────────────────────

export const PackageModel = model<IPackage>("Package", packageSchema);
