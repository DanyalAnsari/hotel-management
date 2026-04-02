import { Types } from "mongoose";
import { HallModel } from "@/models/banquet/halls.model";
import { Errors } from "@/shared/errors/AppError";

// ═══════════════════════════════════════════════════════════════════════════════
// Hall Validation
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Validates that a hall exists and is active.
 * Throws 404 if not found or inactive.
 * Returns the hall document.
 */
export async function validateHall(hallId: string | Types.ObjectId) {
  const hall = await HallModel.findOne({ _id: hallId, isActive: true });
  if (!hall) throw Errors.notFound("Hall not found or inactive");
  return hall;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Slot Validation
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Validates that a slot code is valid for a specific hall.
 * Throws 400 if slot is invalid for that hall.
 * Returns the slot definition.
 */
export function validateSlotCode(hall: any, slotCode: string) {
  const slotDef = hall.slotDefinitions.find((s: any) => s.code === slotCode);
  if (!slotDef) {
    throw Errors.badRequest("Invalid slot code for this hall");
  }
  return slotDef;
}

/**
 * Combined validation: validates hall exists and slot is valid.
 * Throws errors if either fails.
 * Returns { hall, slot }.
 */
export async function validateHallAndSlot(hallId: string | Types.ObjectId, slotCode: string) {
  const hall = await validateHall(hallId);
  const slot = validateSlotCode(hall, slotCode);
  return { hall, slot };
}
