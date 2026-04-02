import { Schema, model, Types } from "mongoose";

// ---------------------------------------------------------------------------
// Slot Holds
// ---------------------------------------------------------------------------

export interface ISlotHold {
  _id: Types.ObjectId;
  hallId: Types.ObjectId;
  eventDate: Date;
  slotCode: string;

  customerId?: Types.ObjectId;
  expiresAt: Date;
  status: string; // HOLD | CONFIRMED | EXPIRED

  createdBy?: Types.ObjectId;
}

const slotHoldSchema = new Schema<ISlotHold>(
  {
    hallId: { type: Schema.Types.ObjectId, ref: "Hall", required: true },
    eventDate: { type: Date, required: true },
    slotCode: { type: String, required: true },

    customerId: { type: Schema.Types.ObjectId, ref: "Customer" },
    expiresAt: { type: Date, required: true },
    status: {
      type: String,
      required: true,
      enum: ["HOLD", "CONFIRMED", "EXPIRED"],
      default: "HOLD",
    },

    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    collection: "slot_holds",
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

// Only one active HOLD per hall + date + slot at a time
slotHoldSchema.index(
  { hallId: 1, eventDate: 1, slotCode: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "HOLD" },
  }
);

// TTL index – MongoDB automatically removes docs once expiresAt is reached
slotHoldSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// ── Model ───────────────────────────────────────────────────────────────────

export const SlotHoldModel = model<ISlotHold>("SlotHold", slotHoldSchema);
