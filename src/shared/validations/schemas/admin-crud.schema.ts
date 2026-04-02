import { z } from "zod";
import { Types } from "mongoose";

const objectId = z.string().refine((id) => Types.ObjectId.isValid(id), "Invalid ObjectId");

// ============================================================================
// L1 — Halls Schema
// ============================================================================
export const hallSchema = z.object({
  name: z.string().min(1).max(100),
  capacity: z.object({
    min: z.number().int().min(1),
    max: z.number().int().min(1),
  }),
  amenities: z.array(z.string()).optional(),
  images: z.array(z.string()).optional(),
  description: z.string().optional(),
  isActive: z.boolean().optional(),
  slotDefinitions: z
    .array(
      z.object({
        code: z.string(),
        name: z.string(),
        startTime: z.string(),
        endTime: z.string(),
        surgeMultiplier: z.number().default(1),
      })
    )
    .min(1),
});

export const updateHallSchema = hallSchema.partial();

// ============================================================================
// L2 — Packages Schema
// ============================================================================
export const packageSchema = z.object({
  name: z.string().min(1).max(100),
  pricePerPlate: z.number().min(0),
  description: z.string().optional(),
  isActive: z.boolean().optional(),
  menuRules: z
    .object({
      maxItems: z.record(z.string(), z.number()).optional(),
      fixedItems: z.array(objectId).optional(),
      allowedItemIds: z.array(objectId).optional(),
      disallowedItemIds: z.array(objectId).optional(),
    })
    .optional(),
  inclusions: z.array(z.string()).optional(),
});

export const updatePackageSchema = packageSchema.partial();

// ============================================================================
// L3 — Menu Items Schema
// ============================================================================
export const menuItemSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  category: z.string(),
  courseType: z.enum([
    "APPETIZER",
    "SOUP",
    "SALAD",
    "MAIN_COURSE",
    "BREAD",
    "RICE",
    "DESSERT",
    "BEVERAGE",
  ]),
  isVeg: z.boolean(),
  isActive: z.boolean().optional(),
  imageUrl: z.string().optional(),
  spicinessLevel: z.enum(["MILD", "MEDIUM", "SPICY"]).optional(),
});

export const updateMenuItemSchema = menuItemSchema.partial();

// ============================================================================
// L4 — Add-Ons Schema
// ============================================================================
export const addOnSchema = z.object({
  name: z.string().min(1).max(100),
  code: z.string().min(1).max(20),
  description: z.string().optional(),
  defaultUnitPrice: z.number().min(0),
  pricingType: z.enum(["PER_UNIT", "PER_GUEST", "FIXED"]),
  category: z.string().optional(),
  isActive: z.boolean().optional(),
});

export const updateAddOnSchema = addOnSchema.partial();

// ============================================================================
// L5 — Pricing Rules Schema
// ============================================================================
export const pricingRuleSchema = z.object({
  name: z.string().min(1).max(100),
  hallIds: z.array(objectId).optional(),
  slotCodes: z.array(z.string()).optional(),
  daysOfWeek: z.array(z.number().min(0).max(6)).optional(),
  dateRange: z
    .object({
      start: z.string().optional(),
      end: z.string().optional(),
    })
    .optional(),
  ruleType: z.enum(["PERCENT_MARKUP", "FLAT_SURCHARGE", "FLAT_DISCOUNT"]),
  valuePercent: z.number().optional(),
  valueAmount: z.number().optional(),
  appliesTo: z.enum(["PER_PLATE_BASE", "TOTAL_BASE", "ADD_ONS"]),
  isActive: z.boolean().optional(),
});

export const updatePricingRuleSchema = pricingRuleSchema.partial();

// ============================================================================
// L6 — Cancellation Policies Schema
// ============================================================================
export const cancellationPolicySchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  rules: z
    .array(
      z.object({
        daysBeforeEvent: z.number().int().min(0),
        refundPercentage: z.number().min(0).max(100),
      })
    )
    .min(1),
  isActive: z.boolean().optional(),
});

export const updateCancellationPolicySchema = cancellationPolicySchema.partial();

// ============================================================================
// L7 — Restaurant Settings Schema
// ============================================================================
export const restaurantSettingsSchema = z.object({
  name: z.string().min(1),
  legalName: z.string().min(1),
  gstin: z.string().optional(),
  address: z.object({
    line1: z.string(),
    line2: z.string().optional(),
    city: z.string(),
    state: z.string(),
    pincode: z.string(),
  }),
  contact: z.object({
    phone: z.string(),
    email: z.string().email(),
    website: z.string().optional(),
  }),
  gst: z.object({
    defaultRate: z.number().min(0),
  }),
  bookingSettings: z.object({
    advanceRequiredPercent: z.number().min(0).max(100),
    holdDurationMinutes: z.number().int().min(1),
    menuLockDaysBeforeEvent: z.number().int().min(0),
  }),
  paymentOptions: z
    .object({
      bankDetails: z.string().optional(),
      upiId: z.string().optional(),
    })
    .optional(),
});

export const updateRestaurantSettingsSchema = restaurantSettingsSchema.partial();

// ============================================================================
// L8 — User Management Schema
// ============================================================================
export const createUserSchema = z.object({
  fullName: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(["ADMIN", "MANAGER", "STAFF"]),
  phoneNumber: z.string().optional(),
  isActive: z.boolean().optional(),
});

export const updateUserSchema = createUserSchema.partial().omit({ password: true });

export const resetPasswordSchema = z.object({
  newPassword: z.string().min(6),
});
