import { z } from "zod";
import { Types } from "mongoose";

/**
 * Schema for creating an enquiry.
 * Validates:
 *  - customerId (optional) — must be valid MongoDB ObjectId if provided
 *  - customerSnapshot (required if no customerId) — must have at least fullName or phone
 *  - hallId (optional) — must be valid MongoDB ObjectId if provided
 *  - eventDate (optional) — must be valid ISO date in future if provided
 *  - slotCode (optional) — min 1 char if provided
 *  - expectedGuests (optional) — positive integer
 *  - occasionType (optional)
 *  - preferredPackageId (optional) — must be valid MongoDB ObjectId if provided
 *  - notes (optional)
 *  - source (required) — one of WALK_IN | PHONE | WHATSAPP | WEBSITE | OTHER
 */
export const createEnquirySchema = z.object({
  body: z
    .object({
      customerId: z
        .string()
        .optional()
        .refine(
          (val) => !val || Types.ObjectId.isValid(val),
          "customerId must be a valid MongoDB ObjectId"
        ),
      customerSnapshot: z
        .object({
          fullName: z.string().optional(),
          phone: z.string().optional(),
        })
        .optional(),
      hallId: z
        .string()
        .optional()
        .refine((val) => !val || Types.ObjectId.isValid(val), "Invalid Hall ID"),
      eventDate: z
        .string()
        .optional()
        .refine((val) => !val || val.match(/^\d{4}-\d{2}-\d{2}/), "Invalid date format")
        .transform((val) => {
          if (!val) return undefined;
          const d = new Date(val);
          d.setUTCHours(0, 0, 0, 0);
          return d;
        })
        .refine((d) => {
          if (!d) return true;
          const today = new Date();
          today.setUTCHours(0, 0, 0, 0);
          return d >= today;
        }, "eventDate must be today or in the future"),
      slotCode: z
        .string()
        .optional()
        .refine((val) => !val || val.length > 0, "slotCode cannot be empty"),
      expectedGuests: z
        .number()
        .optional()
        .refine((val) => !val || val > 0, "expectedGuests must be positive"),
      occasionType: z.string().optional(),
      preferredPackageId: z
        .string()
        .optional()
        .refine(
          (val) => !val || Types.ObjectId.isValid(val),
          "preferredPackageId must be a valid MongoDB ObjectId"
        ),
      notes: z.string().optional(),
      source: z
        .enum(["WALK_IN", "PHONE", "WHATSAPP", "WEBSITE", "OTHER"])
        .refine(
          (val) => ["WALK_IN", "PHONE", "WHATSAPP", "WEBSITE", "OTHER"].includes(val),
          "source must be one of: WALK_IN, PHONE, WHATSAPP, WEBSITE, OTHER"
        ),
    })
    .refine(
      (data) => data.customerId || data.customerSnapshot?.fullName || data.customerSnapshot?.phone,
      {
        message: "Either customerId or customer snapshot (with fullName or phone) is required",
        path: ["customerSnapshot"],
      }
    ),
});

export type CreateEnquiryRequest = z.infer<typeof createEnquirySchema>;

/**
 * Schema for updating an enquiry (PATCH).
 * Validates:
 *  - status (optional) — OPEN | FOLLOW_UP | CONVERTED | DROPPED
 *  - notes (optional) — string
 *  - hallId (optional) — must be valid MongoDB ObjectId if provided
 *  - eventDate (optional) — must be valid ISO date in future if provided
 *  - slotCode (optional) — string, min 1 char
 *  - expectedGuests (optional) — positive integer
 */
export const updateEnquirySchema = z.object({
  params: z.object({
    id: z.string().refine((val) => Types.ObjectId.isValid(val), "Invalid enquiry ID"),
  }),
  body: z.object({
    status: z.enum(["OPEN", "FOLLOW_UP", "CONVERTED", "DROPPED"]).optional(),
    notes: z.string().optional(),
    hallId: z
      .string()
      .optional()
      .refine((val) => !val || Types.ObjectId.isValid(val), "Invalid Hall ID"),
    eventDate: z
      .string()
      .optional()
      .refine((val) => !val || val.match(/^\d{4}-\d{2}-\d{2}/), "Invalid date format")
      .transform((val) => {
        if (!val) return undefined;
        const d = new Date(val);
        d.setUTCHours(0, 0, 0, 0);
        return d;
      })
      .refine((d) => {
        if (!d) return true;
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);
        return d >= today;
      }, "eventDate must be today or in the future"),
    slotCode: z
      .string()
      .optional()
      .refine((val) => !val || val.length > 0, "slotCode cannot be empty"),
    expectedGuests: z
      .number()
      .optional()
      .refine((val) => !val || val > 0, "expectedGuests must be positive"),
  }),
});

export type UpdateEnquiryRequest = z.infer<typeof updateEnquirySchema>;

/**
 * Schema for adding a follow-up to an enquiry (POST /api/enquiries/:id/follow-ups).
 * Validates:
 *  - method (required) — PHONE | WHATSAPP | EMAIL
 *  - outcome (required) — NO_ANSWER | INTERESTED | NOT_INTERESTED | CALLBACK
 *  - notes (optional) — string
 */
export const addFollowUpSchema = z.object({
  params: z.object({
    id: z.string().refine((val) => Types.ObjectId.isValid(val), "Invalid enquiry ID"),
  }),
  body: z.object({
    method: z
      .enum(["PHONE", "WHATSAPP", "EMAIL"])
      .refine(
        (val) => ["PHONE", "WHATSAPP", "EMAIL"].includes(val),
        "method must be one of: PHONE, WHATSAPP, EMAIL"
      ),
    outcome: z
      .enum(["NO_ANSWER", "INTERESTED", "NOT_INTERESTED", "CALLBACK"])
      .refine(
        (val) => ["NO_ANSWER", "INTERESTED", "NOT_INTERESTED", "CALLBACK"].includes(val),
        "outcome must be one of: NO_ANSWER, INTERESTED, NOT_INTERESTED, CALLBACK"
      ),
    notes: z.string().optional(),
  }),
});

export type AddFollowUpRequest = z.infer<typeof addFollowUpSchema>;
