import { Schema, model, Types } from "mongoose";

/** Min / max guest capacity for a hall. */
export interface IHallCapacity {
  min?: number;
  max?: number;
}

/** A single time-slot definition within a hall (e.g. Morning, Evening). */
export interface ISlotDefinition {
  code: string;
  label?: string;
  startTime: string; // local time string, e.g. "10:00"
  endTime: string; // local time string, e.g. "15:00"
  conflictsWith?: string[]; // codes of other slots this one conflicts with
}

export interface IHall {
  code: string;
  name: string;
  description?: string;
  capacity?: IHallCapacity;
  locationHint?: string;

  slotDefinitions: ISlotDefinition[];

  defaultCancellationPolicyId?: Types.ObjectId;
  isActive: boolean;

  // Audit
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
}

// ── Sub-schemas ─────────────────────────────────────────────────────────────

const hallCapacitySchema = new Schema<IHallCapacity>(
  {
    min: { type: Number },
    max: { type: Number },
  },
  { _id: false }
);

const slotDefinitionSchema = new Schema<ISlotDefinition>(
  {
    code: { type: String, required: true },
    label: { type: String },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    conflictsWith: { type: [String], default: [] },
  },
  { _id: false }
);

// ── Main schema ─────────────────────────────────────────────────────────────

const hallSchema = new Schema<IHall>(
  {
    code: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String },
    capacity: { type: hallCapacitySchema },
    locationHint: { type: String },

    slotDefinitions: { type: [slotDefinitionSchema], default: [] },

    defaultCancellationPolicyId: {
      type: Schema.Types.ObjectId,
      ref: "CancellationPolicy",
    },
    isActive: { type: Boolean, default: true },

    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
    strict: true,
    strictQuery: true,
    collection: "halls",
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

hallSchema.index({ code: 1 }, { unique: true });
hallSchema.index({ isActive: 1 });

// ── Model ───────────────────────────────────────────────────────────────────

export const HallModel = model<IHall>("Hall", hallSchema);
