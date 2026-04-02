import { Request, Response } from "express";
import { validateAsync } from "@/shared/validations";
import {
  editBookingParamsSchema,
  editBookingBodySchema,
  modifyAddOnsParamsSchema,
  modifyAddOnsBodySchema,
} from "@/shared/validations/schemas/booking-modification.schema";
import { editBookingDetails, modifyBookingAddOns } from "@/services/booking-modification.service";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { z } from "zod";

// ═══════════════════════════════════════════════════════════════════════════════
// H1 — PATCH /api/bookings/:bookingId
// ═══════════════════════════════════════════════════════════════════════════════

const editSchema = z.object({
  params: editBookingParamsSchema,
  body: editBookingBodySchema,
});

export async function editBookingHandler(req: Request, res: Response) {
  const {
    params: { bookingId },
    body,
  } = await validateAsync(editSchema, req);

  const userId = "000000000000000000000000";
  const result = await editBookingDetails(bookingId, body, userId);
  return ResponseFormatter.success(res, result.message, result);
}

// ═══════════════════════════════════════════════════════════════════════════════
// H2 — PUT /api/bookings/:bookingId/add-ons
// ═══════════════════════════════════════════════════════════════════════════════

const modifyAddOnsSchema = z.object({
  params: modifyAddOnsParamsSchema,
  body: modifyAddOnsBodySchema,
});

export async function modifyAddOnsHandler(req: Request, res: Response) {
  const {
    params: { bookingId },
    body: { addOnSelections },
  } = await validateAsync(modifyAddOnsSchema, req);

  const userId = "000000000000000000000000";
  const result = await modifyBookingAddOns(bookingId, addOnSelections, userId);
  return ResponseFormatter.success(res, result.message, result);
}
