import { Schema, model, Types } from "mongoose";

// ---------------------------------------------------------------------------
// Cancellation Policies
// ---------------------------------------------------------------------------

// ── Sub-interfaces ──────────────────────────────────────────────────────────

/** A single refund tier within a cancellation policy. */
export interface ICancellationRule {
  daysBefore: number;
  refundPercent: number;
}

// ── Main interface ──────────────────────────────────────────────────────────

export interface ICancellationPolicy {
  _id: Types.ObjectId;
  name: string;
  rules: ICancellationRule[];
  appliesFrom?: Date;
  appliesToHalls?: Types.ObjectId[] | null; // null = all halls
  isActive: boolean;

  // Audit (auto-managed by timestamps)
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
}

// ── Sub-schemas ─────────────────────────────────────────────────────────────

const cancellationRuleSchema = new Schema<ICancellationRule>(
  {
    daysBefore: { type: Number, required: true },
    refundPercent: { type: Number, required: true },
  },
  { _id: false }
);

// ── Main schema ─────────────────────────────────────────────────────────────

const cancellationPolicySchema = new Schema<ICancellationPolicy>(
  {
    name: { type: String, required: true },
    rules: { type: [cancellationRuleSchema], default: [] },
    appliesFrom: { type: Date },
    appliesToHalls: {
      type: [{ type: Schema.Types.ObjectId, ref: "Hall" }],
      default: null,
    },
    isActive: { type: Boolean, default: true },

    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    collection: "cancellation_policies",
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

cancellationPolicySchema.index({ isActive: 1, appliesFrom: 1 });

// ── Model ───────────────────────────────────────────────────────────────────

export const CancellationPolicyModel = model<ICancellationPolicy>(
  "CancellationPolicy",
  cancellationPolicySchema
);
