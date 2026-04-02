import { Schema, Types } from "mongoose";

export interface IBookingCancellation {
  status?: string; // NOT_CANCELLED | CANCELLED
  cancelledAt?: Date | null;
  cancelledBy?: Types.ObjectId | null;
  reason?: string | null;
  cancellationPolicySnapshot?: object | null;
  refundAmount?: Types.Decimal128 | null;
}

export const bookingCancellationSchema = new Schema<IBookingCancellation>(
  {
    status: { type: String },
    cancelledAt: { type: Date, default: null },
    cancelledBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reason: { type: String, default: null },
    cancellationPolicySnapshot: { type: Schema.Types.Mixed, default: null },
    refundAmount: { type: Schema.Types.Decimal128, default: null },
  },
  { _id: false }
);
