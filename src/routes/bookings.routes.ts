import { Router } from "express";
import { createBooking } from "@/controllers/booking/booking.controller";
import { addPaymentToBooking } from "@/controllers/payment/payment.controller";
import { generateInvoice } from "@/controllers/payment/invoice.controller";
import { cancelBooking } from "@/controllers/booking/cancellation.controller";
import {
  getAvailableItems,
  saveMenu,
  lockMenuHandler,
  unlockMenuHandler,
} from "@/controllers/menu/menu.controller";
import {
  editBookingHandler,
  modifyAddOnsHandler,
} from "@/controllers/booking/booking-modification.controller";
import { blockSlotHandler, unblockSlotHandler } from "@/controllers/admin/block.controller";
import {
  searchBookingsHandler,
  getBookingDetailHandler,
} from "@/controllers/dashboard/search.controller";

const router = Router();

/**
 * POST /api/bookings
 * Create a new booking with complete validation, pricing, and slot management
 */
router.post("/", createBooking);

/**
 * POST /api/bookings/:bookingId/payments
 * Record a payment (ADVANCE, FINAL, or REFUND) against a booking
 */
router.post("/:bookingId/payments", addPaymentToBooking);

/**
 * GET /api/bookings/:bookingId/invoice
 * Generate invoice for a confirmed/completed booking
 */
router.get("/:bookingId/invoice", generateInvoice);

/**
 * POST /api/bookings/:bookingId/cancel
 * Cancel a booking with policy-based refund calculation
 */
router.post("/:bookingId/cancel", cancelBooking);

router.get("/:bookingId/menu/available-items", getAvailableItems);
router.put("/:bookingId/menu", saveMenu);
router.post("/:bookingId/menu/lock", lockMenuHandler);
router.post("/:bookingId/menu/unlock", unlockMenuHandler);

router.patch("/:bookingId", editBookingHandler);
router.put("/:bookingId/add-ons", modifyAddOnsHandler);

router.post("/block", blockSlotHandler);
router.post("/:bookingId/unblock", unblockSlotHandler);

router.get("/search", searchBookingsHandler);
router.get("/:bookingId", getBookingDetailHandler);

export default router;
