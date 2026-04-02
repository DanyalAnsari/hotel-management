import { Request, Response } from "express";
import { validateAsync } from "@/shared/validations";
import {
  getAvailableMenuItemsParamsSchema,
  getAvailableMenuItemsQuerySchema,
  updateMenuParamsSchema,
  updateMenuBodySchema,
  lockMenuParamsSchema,
  unlockMenuParamsSchema,
  unlockMenuBodySchema,
} from "@/shared/validations/schemas/menu.schema";
import {
  getAvailableMenuItems,
  saveMenuSelection,
  lockMenu,
  unlockMenu,
} from "@/services/menu.service";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { z } from "zod";

// ═══════════════════════════════════════════════════════════════════════════════
// G1 — GET /api/bookings/:bookingId/menu/available-items
// ═══════════════════════════════════════════════════════════════════════════════

const getAvailableItemsSchema = z.object({
  params: getAvailableMenuItemsParamsSchema,
  query: getAvailableMenuItemsQuerySchema,
});

export async function getAvailableItems(req: Request, res: Response) {
  const {
    params: { bookingId },
    query: { courseType },
  } = await validateAsync(getAvailableItemsSchema, req);

  const result = await getAvailableMenuItems(bookingId, courseType);
  return ResponseFormatter.success(res, "Available menu items retrieved", result);
}

// ═══════════════════════════════════════════════════════════════════════════════
// G2 — PUT /api/bookings/:bookingId/menu
// ═══════════════════════════════════════════════════════════════════════════════

const saveMenuSchema = z.object({
  params: updateMenuParamsSchema,
  body: updateMenuBodySchema,
});

export async function saveMenu(req: Request, res: Response) {
  const {
    params: { bookingId },
    body: { items, notes, finalize },
  } = await validateAsync(saveMenuSchema, req);

  // TODO: Replace with authenticated user ID from middleware
  const userId = "000000000000000000000000";

  const result = await saveMenuSelection({
    bookingId,
    items,
    notes,
    finalize,
    userId,
  });

  return ResponseFormatter.success(
    res,
    finalize ? "Menu finalized successfully" : "Menu saved as draft",
    result,
    200
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// G3 — POST /api/bookings/:bookingId/menu/lock
// ═══════════════════════════════════════════════════════════════════════════════

const lockMenuSchema = z.object({
  params: lockMenuParamsSchema,
});

export async function lockMenuHandler(req: Request, res: Response) {
  const {
    params: { bookingId },
  } = await validateAsync(lockMenuSchema, req);

  const userId = "000000000000000000000000";

  const result = await lockMenu(bookingId, userId);
  return ResponseFormatter.success(res, result.message, result);
}

// ═══════════════════════════════════════════════════════════════════════════════
// G4 — POST /api/bookings/:bookingId/menu/unlock
// ═══════════════════════════════════════════════════════════════════════════════

const unlockMenuSchema = z.object({
  params: unlockMenuParamsSchema,
  body: unlockMenuBodySchema,
});

export async function unlockMenuHandler(req: Request, res: Response) {
  const {
    params: { bookingId },
    body: { reason },
  } = await validateAsync(unlockMenuSchema, req);

  const userId = "000000000000000000000000";

  const result = await unlockMenu(bookingId, reason, userId);
  return ResponseFormatter.success(res, result.message, result);
}
