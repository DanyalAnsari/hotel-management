import { z } from "zod";
import { Types } from "mongoose";

// ============================================================================
// GET /api/bookings/:bookingId/menu/available-items
// ============================================================================
export const getAvailableMenuItemsParamsSchema = z.object({
  bookingId: z
    .string()
    .refine((id) => Types.ObjectId.isValid(id), "Invalid booking ID"),
});

export const getAvailableMenuItemsQuerySchema = z.object({
  courseType: z
    .enum([
      "APPETIZER",
      "STARTER",
      "SOUP",
      "SALAD",
      "MAIN",
      "BREAD",
      "RICE",
      "DESSERT",
      "BEVERAGE",
    ])
    .optional(),
});

export type TGetAvailableMenuItemsQuery = z.infer<
  typeof getAvailableMenuItemsQuerySchema
>;

// ============================================================================
// PUT /api/bookings/:bookingId/menu
// ============================================================================
export const updateMenuParamsSchema = z.object({
  bookingId: z
    .string()
    .refine((id) => Types.ObjectId.isValid(id), "Invalid booking ID"),
});

export const updateMenuBodySchema = z.object({
  items: z
    .array(
      z.object({
        itemId: z.string().refine((id) => Types.ObjectId.isValid(id), {
          message: "Invalid item ID",
        }),
      })
    )
    .min(1, "At least one menu item is required"),

  notes: z.string().max(500).optional(),
  finalize: z.boolean().default(false),
});

export type TUpdateMenuBody = z.infer<typeof updateMenuBodySchema>;

// ============================================================================
// POST /api/bookings/:bookingId/menu/lock
// ============================================================================
export const lockMenuParamsSchema = z.object({
  bookingId: z
    .string()
    .refine((id) => Types.ObjectId.isValid(id), "Invalid booking ID"),
});

// No body schema needed for lock

// ============================================================================
// POST /api/bookings/:bookingId/menu/unlock
// ============================================================================
export const unlockMenuParamsSchema = z.object({
  bookingId: z
    .string()
    .refine((id) => Types.ObjectId.isValid(id), "Invalid booking ID"),
});

export const unlockMenuBodySchema = z.object({
  reason: z
    .string()
    .min(1, "Reason is required")
    .max(500, "Reason must be under 500 characters"),
});

export type TUnlockMenuBody = z.infer<typeof unlockMenuBodySchema>;
