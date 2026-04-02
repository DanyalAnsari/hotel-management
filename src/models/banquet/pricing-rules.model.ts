import { Schema, model, Types } from "mongoose";

// ---------------------------------------------------------------------------
// Pricing Rules
// ---------------------------------------------------------------------------

// ── Sub-interfaces ──────────────────────────────────────────────────────────

/** Date range during which the pricing rule is applicable. */
export interface IPricingRuleDateRange {
  start?: Date;
  end?: Date;
}

// ── Main interface ──────────────────────────────────────────────────────────

export interface IPricingRule {
  _id: Types.ObjectId;
  name: string;

  hallIds?: Types.ObjectId[];
  slotCodes?: string[];

  daysOfWeek?: number[]; // 0 = Sunday … 6 = Saturday

  dateRange?: IPricingRuleDateRange;

  ruleType?: string; // PERCENT_MARKUP | FLAT_SURCHARGE | FLAT_DISCOUNT
  valuePercent?: number | null;
  valueAmount?: Types.Decimal128 | null;

  appliesTo?: string; // PER_PLATE_BASE | TOTAL_BASE | ADD_ONS

  isActive: boolean;

  // Audit (auto-managed by timestamps)
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
}

// ── Sub-schemas ─────────────────────────────────────────────────────────────

const pricingRuleDateRangeSchema = new Schema<IPricingRuleDateRange>(
  {
    start: { type: Date },
    end: { type: Date },
  },
  { _id: false }
);

// ── Main schema ─────────────────────────────────────────────────────────────

const pricingRuleSchema = new Schema<IPricingRule>(
  {
    name: { type: String, required: true },

    hallIds: [{ type: Schema.Types.ObjectId, ref: "Hall" }],
    slotCodes: { type: [String], default: [] },

    daysOfWeek: { type: [Number], default: [] },

    dateRange: { type: pricingRuleDateRangeSchema },

    ruleType: { type: String },
    valuePercent: { type: Number, default: null },
    valueAmount: { type: Schema.Types.Decimal128, default: null },

    appliesTo: { type: String },

    isActive: { type: Boolean, default: true },

    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    collection: "pricing_rules",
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

pricingRuleSchema.index({ isActive: 1, hallIds: 1, "dateRange.start": 1, "dateRange.end": 1 });
pricingRuleSchema.index({ isActive: 1, slotCodes: 1, "dateRange.start": 1, "dateRange.end": 1 });

// ── Model ───────────────────────────────────────────────────────────────────

export const PricingRuleModel = model<IPricingRule>("PricingRule", pricingRuleSchema);
