import { Request, Response } from "express";
import { validateAsync } from "@/shared/validations";
import {
  blockSlotBodySchema,
  unblockSlotParamsSchema,
} from "@/shared/validations/schemas/block.schema";
import { blockSlot, unblockSlot } from "@/services/block.service";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { z } from "zod";

// ═══════════════════════════════════════════════════════════════════════════════
// I1 — POST /api/bookings/block
// ═══════════════════════════════════════════════════════════════════════════════

const blockSchema = z.object({
  body: blockSlotBodySchema,
});

export async function blockSlotHandler(req: Request, res: Response) {
  const {
    body: { hallId, eventDate, slotCode, reason },
  } = await validateAsync(blockSchema, req);

  const userId = "000000000000000000000000";

  const result = await blockSlot({ hallId, eventDate, slotCode, reason, userId });
  return ResponseFormatter.success(res, "Slot blocked successfully", result, 201);
}

// ═══════════════════════════════════════════════════════════════════════════════
// I2 — POST /api/bookings/:bookingId/unblock
// ═══════════════════════════════════════════════════════════════════════════════

const unblockSchema = z.object({
  params: unblockSlotParamsSchema,
});

export async function unblockSlotHandler(req: Request, res: Response) {
  const {
    params: { bookingId },
  } = await validateAsync(unblockSchema, req);

  const userId = "000000000000000000000000";

  const result = await unblockSlot(bookingId, userId);
  return ResponseFormatter.success(res, result.message, result);
}
