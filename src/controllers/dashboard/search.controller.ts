import { Request, Response } from "express";
import { validateAsync } from "@/shared/validations";
import {
  searchBookingsQuerySchema,
  bookingDetailParamsSchema,
} from "@/shared/validations/schemas/dashboard.schema";
import { searchBookings, getBookingDetail } from "@/services/search.service";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { z } from "zod";

// ═══════════════════════════════════════════════════════════════════════════════
// J2 — GET /api/bookings/search
// ═══════════════════════════════════════════════════════════════════════════════

const searchSchema = z.object({
  query: searchBookingsQuerySchema,
});

export async function searchBookingsHandler(req: Request, res: Response) {
  const {
    query: { q, status, hallId, fromDate, toDate, page, limit },
  } = await validateAsync(searchSchema, req);

  const result = await searchBookings({ q, status, hallId, fromDate, toDate, page, limit });
  return ResponseFormatter.success(res, "Bookings search results", result);
}

// ═══════════════════════════════════════════════════════════════════════════════
// J4 — GET /api/bookings/:bookingId
// ═══════════════════════════════════════════════════════════════════════════════

const detailSchema = z.object({
  params: bookingDetailParamsSchema,
});

export async function getBookingDetailHandler(req: Request, res: Response) {
  const {
    params: { bookingId },
  } = await validateAsync(detailSchema, req);

  const result = await getBookingDetail(bookingId);
  return ResponseFormatter.success(res, "Booking details retrieved", result);
}
