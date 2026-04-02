import { Request, Response } from "express";
import { HydratedDocument, Types } from "mongoose";
import { BookingModel, IBooking } from "@/models/bookings/bookings.model";
import { CustomerModel } from "@/models/users/customer.model";
import { HallModel } from "@/models/banquet/halls.model";
import { PackageModel } from "@/models/banquet/packages.model";
import { AddOnModel } from "@/models/banquet/add-ons.model";
import { SlotHoldModel } from "@/models/banquet/slot-holds.model";
import { EnquiryModel } from "@/models/enquiry/enquiries.model";
import { Errors } from "@/shared/errors/AppError";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { validateAsync } from "@/shared/validations";
import { createBookingSchema } from "@/shared/validations/schemas/booking.schema";
import {
  generateBookingNumber,
  checkSlotAvailability,
  calculateBookingPricing,
} from "@/services/booking.service";
import {
  IBookingAddOn,
  IBookingCustomerSnapshot,
  IBookingHallSnapshot,
  IBookingPackage,
} from "@/models/bookings/sub-models/booking-snapshots.model";

/**
 * POST /api/bookings
 *
 * Creates a new booking with complete validation, pricing, and slot management.
 *
 * FLOW:
 * STEP 1 — Validate Core Inputs
 * STEP 2 — Validate Package
 * STEP 3 — Validate Add-Ons
 * STEP 4 — Check Availability (STRICT)
 * STEP 5 — Build Snapshots
 * STEP 6 — Calculate Pricing
 * STEP 7 — Generate Booking Number
 * STEP 8 — Create Booking Document
 * STEP 9 — Clean Up Hold
 * STEP 10 — Update Enquiry
 * STEP 11 — Return booking
 */
export const createBooking = async (req: Request, res: Response) => {
  const {
    body: {
      enquiryId,
      slotHoldId,
      customerId,
      hallId,
      eventDate,
      slotCode,
      expectedGuests,
      occasionType,
      packageId,
      addOnSelections,
      specialRequests,
    },
  } = await validateAsync(createBookingSchema, req);

  // 1a. Verify customer exists
  const customer = await CustomerModel.findById(customerId);
  if (!customer) throw Errors.notFound("Customer not found");

  // 1b. Verify hall exists + active
  const hall = await HallModel.findOne({ _id: hallId, isActive: true });
  if (!hall) throw Errors.notFound("Hall not found or inactive");

  // 1c. Verify slot code valid for hall
  const slotDef = hall.slotDefinitions.find((s) => s.code === slotCode);
  if (!slotDef) throw Errors.badRequest("Invalid slot code for this hall");

  // 1d. Verify expectedGuests is positive
  if (expectedGuests <= 0) {
    throw Errors.badRequest("Expected guests must be a positive number");
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 2 — Validate Package
  // ─────────────────────────────────────────────────────────────────────────

  const pkg = await PackageModel.findOne({ _id: packageId, isActive: true });
  if (!pkg) throw Errors.notFound("Package not found or inactive");

  // 2a. Check package availability for this hall
  if (pkg.hallIds && pkg.hallIds.length > 0) {
    const hallInPackage = pkg.hallIds.some((h) => h.equals(hallId));
    if (!hallInPackage) {
      throw Errors.badRequest("Package not available for this hall");
    }
  }

  // 2b. Check package date range
  const now = new Date();
  const activeFrom = pkg.activeFrom || new Date(0);
  const activeTo = pkg.activeTo || new Date(8640000000000000);

  if (eventDate < activeFrom || eventDate > activeTo) {
    throw Errors.badRequest("Package not available for this date");
  }

  // 2c. Check minimum guests
  if (pkg.minGuests && expectedGuests < pkg.minGuests) {
    throw Errors.badRequest(`Minimum ${pkg.minGuests} guests required for this package`);
  }

  // 2d. Check maximum guests
  if (pkg.maxGuests && expectedGuests > pkg.maxGuests) {
    throw Errors.badRequest(`Maximum ${pkg.maxGuests} guests allowed for this package`);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 3 — Validate Add-Ons
  // ─────────────────────────────────────────────────────────────────────────

  const validatedAddOns: Map<string, IAddOnWithAmount> = new Map();

  for (const selection of addOnSelections || []) {
    const addOn = await AddOnModel.findOne({
      _id: selection.addOnId,
      isActive: true,
    });

    if (!addOn) {
      throw Errors.notFound(`Add-on ${selection.addOnId} not found`);
    }

    // 3a. Check add-on availability for this hall
    if (addOn.hallIds && addOn.hallIds.length > 0) {
      const hallInAddOn = addOn.hallIds.some((h) => h.equals(hallId));
      if (!hallInAddOn) {
        throw Errors.badRequest("Add-on not available for this hall");
      }
    }

    // 3b. Validate quantity
    if (selection.quantity <= 0) {
      throw Errors.badRequest("Invalid quantity");
    }

    // Store for snapshot building
    const unitPrice = addOn.defaultUnitPrice ? Number(addOn.defaultUnitPrice.toString()) : 0;
    const totalPrice = unitPrice * selection.quantity;

    validatedAddOns.set(selection.addOnId.toString(), {
      addOn,
      quantity: selection.quantity,
      unitPrice,
      totalPrice,
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 4 — Check Availability (STRICT)
  // ─────────────────────────────────────────────────────────────────────────

  let activeHold = null;

  if (slotHoldId) {
    // 4a. Verify hold exists, not expired, and active
    activeHold = await SlotHoldModel.findOne({
      _id: slotHoldId,
      status: "HOLD",
      expiresAt: { $gt: now },
    });

    if (!activeHold) {
      throw Errors.badRequest("Hold expired or invalid");
    }

    // 4b. Verify hold matches booking details
    if (
      !activeHold.hallId.equals(hallId) ||
      activeHold.eventDate.getTime() !== eventDate.getTime() ||
      activeHold.slotCode !== slotCode
    ) {
      throw Errors.badRequest("Hold does not match booking details");
    }
  } else {
    // 4c. Check strict availability (without hold)
    const availability = await checkSlotAvailability(hallId, eventDate, slotCode);
    if (!availability.available) {
      throw Errors.conflict("Slot unavailable");
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 5 — Build Snapshots
  // ─────────────────────────────────────────────────────────────────────────

  // 5a. Customer snapshot
  const primaryPhone = customer.phones.find((p) => p.primary)?.number;
  const customerSnapshot: IBookingCustomerSnapshot = {
    fullName: customer.fullName,
    phone: primaryPhone || customer.phones[0]?.number,
    email: customer.email,
  };

  // 5b. Hall snapshot
  const hallSnapshot: IBookingHallSnapshot = {
    name: hall.name,
  };

  // 5c. Package snapshot
  const packageSnapshot: IBookingPackage = {
    packageId: pkg._id,
    code: pkg.code,
    name: pkg.name,
    pricingType: pkg.pricingType,
    perPlatePrice: pkg.perPlatePriceAdult,
    minGuests: pkg.minGuests,
  };

  // 5d. Add-ons snapshot - from selections + included free ones
  const addOnsSnapshot: IBookingAddOn[] = [];

  // Add selected add-ons
  for (const [, { addOn, quantity, unitPrice, totalPrice }] of validatedAddOns) {
    addOnsSnapshot.push({
      addOnId: addOn._id,
      code: addOn.code,
      name: addOn.name,
      quantity,
      unitPrice: new Types.Decimal128(String(unitPrice)),
      totalPrice: new Types.Decimal128(String(totalPrice)),
    });
  }

  // Add included add-ons from package (free ones)
  for (const includedId of pkg.includedAddOnIds || []) {
    const alreadySelected = validatedAddOns.has(includedId.toString());
    if (!alreadySelected) {
      const freeAddOn = await AddOnModel.findById(includedId);
      if (freeAddOn) {
        addOnsSnapshot.push({
          addOnId: freeAddOn._id,
          code: freeAddOn.code,
          name: freeAddOn.name,
          quantity: 1,
          unitPrice: new Types.Decimal128("0.00"),
          totalPrice: new Types.Decimal128("0.00"),
        });
      }
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 6 — Calculate Pricing
  // ─────────────────────────────────────────────────────────────────────────

  const pricing = await calculateBookingPricing({
    pkg: packageSnapshot,
    addOns: addOnsSnapshot,
    expectedGuests,
    hallId,
    slotCode,
    eventDate,
    extraMenuChargePerPlate: 0, // Menu not selected yet
  });

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 7 — Generate Booking Number
  // ─────────────────────────────────────────────────────────────────────────

  const bookingNumber = await generateBookingNumber();

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 8 — Create Booking Document
  // ─────────────────────────────────────────────────────────────────────────

  const currentUser = (req as any).user?._id;

  const bookingDoc: Partial<IBooking> = {
    bookingNumber,
    enquiryId: enquiryId ? new Types.ObjectId(enquiryId) : undefined,
    customerId: new Types.ObjectId(customerId),
    customerSnapshot,
    hallId: new Types.ObjectId(hallId),
    hallSnapshot,
    eventDate,
    slotCode,
    expectedGuests,
    finalGuestCount: null,
    occasionType,
    status: "PENDING_ADVANCE",

    package: packageSnapshot,
    addOns: addOnsSnapshot,

    menuSelection: {
      status: "DRAFT",
      lockedAt: undefined,
      notes: undefined,
      items: [],
      summary: undefined,
    },

    pricing,

    paymentSummary: {
      totalPaid: new Types.Decimal128("0.00"),
      totalRefunded: new Types.Decimal128("0.00"),
      balanceDue: pricing.grandTotal,
    },

    payments: [],
    invoice: undefined,

    cancellation: {
      status: "NOT_CANCELLED",
      cancelledAt: null,
      cancelledBy: null,
      reason: null,
      cancellationPolicySnapshot: null,
      refundAmount: null,
    },

    statusHistory: [
      {
        from: null,
        to: "PENDING_ADVANCE",
        changedAt: now,
        changedBy: currentUser,
        note: "Booking created",
      },
    ],

    specialRequests: specialRequests,

    createdBy: currentUser,
    updatedBy: currentUser,
  };

  // Create with error handling for duplicate slot
  let booking: HydratedDocument<IBooking>;
  try {
    const newBooking = await BookingModel.create(bookingDoc);
    booking = newBooking;
  } catch (err: any) {
    if (err.code === 11000) {
      throw Errors.conflict("Slot was just booked by someone else");
    }
    throw err;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 9 — Clean Up Hold
  // ─────────────────────────────────────────────────────────────────────────

  if (slotHoldId && activeHold) {
    await SlotHoldModel.updateOne({ _id: slotHoldId }, { status: "CONFIRMED" });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 10 — Update Enquiry
  // ─────────────────────────────────────────────────────────────────────────

  if (enquiryId) {
    await EnquiryModel.updateOne(
      { _id: enquiryId },
      {
        status: "CONVERTED",
        convertedBookingId: booking._id,
        updatedAt: now,
        updatedBy: currentUser,
      }
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 11 — Return booking
  // ─────────────────────────────────────────────────────────────────────────

  return ResponseFormatter.success(res, "Booking created successfully", booking, 201);
};

// ═══════════════════════════════════════════════════════════════════════════════
// Helper Interfaces
// ═══════════════════════════════════════════════════════════════════════════════

interface IAddOnWithAmount {
  addOn: any;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}
