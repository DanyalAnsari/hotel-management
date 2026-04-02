import { z } from "zod";
import { Types } from "mongoose";

// ============================================================================
// GET /api/bookings/search — Search bookings (paginated)
// ============================================================================
export const searchBookingsQuerySchema = z.object({
  q: z.string().optional(), // booking number, customer name, or phone
  status: z
    .enum(["DRAFT", "PENDING_ADVANCE", "CONFIRMED", "COMPLETED", "CANCELLED", "BLOCKED"])
    .optional(),
  hallId: z
    .string()
    .refine((id) => Types.ObjectId.isValid(id), "Invalid hall ID")
    .optional(),
  fromDate: z
    .string()
    .refine((d) => !isNaN(Date.parse(d)), "Invalid from date")
    .optional(),
  toDate: z
    .string()
    .refine((d) => !isNaN(Date.parse(d)), "Invalid to date")
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type TSearchBookingsQuery = z.infer<typeof searchBookingsQuerySchema>;

// ============================================================================
// GET /api/bookings/:bookingId — Single booking detail
// ============================================================================
export const bookingDetailParamsSchema = z.object({
  bookingId: z.string().refine((id) => Types.ObjectId.isValid(id), "Invalid booking ID"),
});

// ============================================================================
// GET /api/customers/search — Search customers (paginated)
// ============================================================================
export const searchCustomersQuerySchema = z.object({
  q: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type TSearchCustomersQuery = z.infer<typeof searchCustomersQuerySchema>;
