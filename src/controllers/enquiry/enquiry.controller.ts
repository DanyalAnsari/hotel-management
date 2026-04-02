import { HallModel } from "@/models/banquet/halls.model";
import { PackageModel } from "@/models/banquet/packages.model";
import { EnquiryModel } from "@/models/enquiry/enquiries.model";
import { CustomerModel } from "@/models/users/customer.model";
import * as enquiryService from "@/services/enquiry.service";
import { Errors } from "@/shared/errors/AppError";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { validateAsync } from "@/shared/validations";
import {
  createEnquirySchema,
  updateEnquirySchema,
  addFollowUpSchema,
} from "@/shared/validations/schemas/enquiry.schema";
import { Request, Response } from "express";
import { Types } from "mongoose";
import { validateHallAndSlot } from "@/shared/utils/validation.utils";
import { extractUserId } from "@/shared/utils/auth.utils";

/**
 * POST /api/enquiries
 *
 * Creates a new enquiry with optional availability check.
 *
 * FLOW:
 * STEP 1 — Validate input
 * STEP 2 — Auto-populate customer snapshot if customerId provided but no snapshot
 * STEP 3 — Soft availability check (non-blocking) if hallId + eventDate + slotCode provided
 * STEP 4 — Create enquiry
 * STEP 5 — Return enquiry + availability note
 */
export const createEnquiry = async (req: Request, res: Response) => {
  const {
    body: {
      customerId,
      customerSnapshot,
      hallId,
      eventDate,
      slotCode,
      expectedGuests,
      occasionType,
      preferredPackageId,
      notes,
      source,
    },
  } = await validateAsync(createEnquirySchema, req);

  // 1a. If customerId provided → verify customer exists
  let resolvedCustomerSnapshot = customerSnapshot;
  if (customerId) {
    const customer = await CustomerModel.findById(customerId);
    if (!customer) throw Errors.notFound("Customer not found");

    if (!resolvedCustomerSnapshot) {
      const primaryPhone = customer.phones.find((p) => p.primary)?.number;
      resolvedCustomerSnapshot = {
        fullName: customer.fullName,
        phone: primaryPhone,
      };
    }
  }

  // 1b. If hallId + slotCode provided → validate both exist
  if (hallId && slotCode) {
    await validateHallAndSlot(hallId, slotCode);
  } else if (hallId) {
    // Only validating hall if provided
    const hall = await HallModel.findOne({ _id: hallId, isActive: true });
    if (!hall) throw Errors.notFound("Hall not found or inactive");
  }

  // 1c. If preferredPackageId → verify package exists + active
  if (preferredPackageId) {
    const pkg = await PackageModel.findOne({ _id: preferredPackageId, isActive: true });
    if (!pkg) throw Errors.notFound("Preferred package not found or inactive");
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 3 — Soft availability check (non-blocking)
  // ─────────────────────────────────────────────────────────────────────────

  let availabilityNote: string | undefined;
  if (hallId && eventDate && slotCode) {
    const availabilityResult = await enquiryService.checkSlotAvailability(
      hallId,
      eventDate,
      slotCode
    );
    availabilityNote = availabilityResult.available
      ? "Slot is currently available"
      : "Slot is currently booked — suggest alternate";
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 4 — Create Enquiry
  // ─────────────────────────────────────────────────────────────────────────

  const userId = extractUserId(req);

  const enquiryDoc = await EnquiryModel.create({
    customerId: customerId || undefined,
    customerSnapshot: resolvedCustomerSnapshot,
    hallId: hallId || undefined,
    eventDate: eventDate || undefined,
    slotCode: slotCode || undefined,
    expectedGuests: expectedGuests || undefined,
    occasionType: occasionType || undefined,
    preferredPackageId: preferredPackageId || undefined,
    notes: notes || undefined,
    source,
    status: "OPEN",
    convertedBookingId: null,
    createdBy: userId,
    updatedBy: userId,
  });

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 5 — Return Enquiry + Availability Note
  // ─────────────────────────────────────────────────────────────────────────

  return ResponseFormatter.success(
    res,
    "Enquiry created successfully",
    {
      enquiry: enquiryDoc,
      ...(availabilityNote && { availabilityNote }),
    },
    201
  );
};

/**
 * PATCH /api/enquiries/:id
 *
 * Updates an existing enquiry.
 *
 * FLOW:
 * STEP 1 — Validate enquiry exists and not closed (CONVERTED/DROPPED)
 * STEP 2 — If changing hallId/eventDate/slotCode, re-run soft availability check (non-blocking)
 * STEP 3 — Update fields + timestamps + updatedBy
 * STEP 4 — Return updated enquiry + availability note if applicable
 */
export const updateEnquiry = async (req: Request, res: Response) => {
  const {
    params: { id },
    body: { status, notes, hallId, eventDate, slotCode, expectedGuests },
  } = await validateAsync(updateEnquirySchema, req);

  // 1a. Enquiry exists
  const enquiry = await EnquiryModel.findById(id);
  if (!enquiry) throw Errors.notFound("Enquiry not found");

  // 1b. Current status not CONVERTED or DROPPED (can't edit closed enquiries)
  if (enquiry.status === "CONVERTED" || enquiry.status === "DROPPED") {
    throw Errors.badRequest("Cannot update a closed enquiry (CONVERTED or DROPPED)");
  }

  // 1c. If changing hallId → validate hall and slot if provided
  if (hallId && hallId !== enquiry.hallId?.toString()) {
    if (slotCode) {
      await validateHallAndSlot(hallId, slotCode);
    } else {
      const hall = await HallModel.findOne({ _id: hallId, isActive: true });
      if (!hall) throw Errors.notFound("Hall not found or inactive");
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 2 — Soft availability check (non-blocking if changing slot info)
  // ─────────────────────────────────────────────────────────────────────────

  let availabilityNote: string | undefined;
  const finalHallId = hallId || enquiry.hallId;
  const finalEventDate = eventDate || enquiry.eventDate;
  const finalSlotCode = slotCode || enquiry.slotCode;

  // Only check if all three are present AND something changed
  if (finalHallId && finalEventDate && finalSlotCode && (hallId || eventDate || slotCode)) {
    const availabilityResult = await enquiryService.checkSlotAvailability(
      finalHallId.toString(),
      finalEventDate,
      finalSlotCode
    );
    availabilityNote = availabilityResult.available
      ? "Slot is currently available"
      : "Slot is currently booked — suggest alternate";
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 3 — Update fields + timestamps + updatedBy
  // ─────────────────────────────────────────────────────────────────────────

  const userId = extractUserId(req);

  enquiry.status = status ?? enquiry.status;
  enquiry.notes = notes ?? enquiry.notes;
  enquiry.hallId = hallId ? new Types.ObjectId(hallId) : enquiry.hallId;
  enquiry.eventDate = eventDate ?? enquiry.eventDate;
  enquiry.slotCode = slotCode ?? enquiry.slotCode;
  enquiry.expectedGuests = expectedGuests ?? enquiry.expectedGuests;
  enquiry.updatedBy = userId;

  await enquiry.save();

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 4 — Return updated enquiry + availability note
  // ─────────────────────────────────────────────────────────────────────────

  return ResponseFormatter.success(res, "Enquiry updated successfully", {
    enquiry,
    ...(availabilityNote && { availabilityNote }),
  });
};

/**
 * POST /api/enquiries/:id/follow-ups
 *
 * Adds a follow-up contact record to an enquiry.
 *
 * FLOW:
 * STEP 1 — Validate enquiry exists and not closed (CONVERTED/DROPPED)
 * STEP 2 — Push follow-up to followUps array
 * STEP 3 — If outcome === "NOT_INTERESTED", optionally auto-update status → "DROPPED"
 * STEP 4 — If outcome === "INTERESTED", update status → "FOLLOW_UP"
 * STEP 5 — Update updatedAt, updatedBy
 */
export const addFollowUp = async (req: Request, res: Response) => {
  const {
    params: { id },
    body: { method, outcome, notes },
  } = await validateAsync(addFollowUpSchema, req);

  // 1a. Enquiry exists and not closed
  const enquiry = await EnquiryModel.findById(id);
  if (!enquiry) throw Errors.notFound("Enquiry not found");

  if (enquiry.status === "CONVERTED" || enquiry.status === "DROPPED") {
    throw Errors.badRequest("Cannot add follow-up to a closed enquiry (CONVERTED or DROPPED)");
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 2 — Push follow-up to followUps array
  // ─────────────────────────────────────────────────────────────────────────

  const userId = extractUserId(req);

  enquiry.followUps = enquiry.followUps || [];
  enquiry.followUps.push({
    contactedAt: new Date(),
    contactedBy: userId || new Types.ObjectId(),
    method,
    outcome,
    notes: notes ?? undefined,
  });

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 3 — If outcome === "NOT_INTERESTED", auto-update status → "DROPPED"
  // ─────────────────────────────────────────────────────────────────────────

  if (outcome === "NOT_INTERESTED") {
    enquiry.status = "DROPPED";
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 4 — If outcome === "INTERESTED", update status → "FOLLOW_UP"
  // ─────────────────────────────────────────────────────────────────────────

  if (outcome === "INTERESTED") {
    enquiry.status = "FOLLOW_UP";
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 5 — Update updatedAt, updatedBy
  // ─────────────────────────────────────────────────────────────────────────

  enquiry.updatedBy = userId;
  await enquiry.save();

  // ─────────────────────────────────────────────────────────────────────────
  // Return updated enquiry with follow-ups
  // ─────────────────────────────────────────────────────────────────────────

  return ResponseFormatter.success(
    res,
    "Follow-up added successfully",
    {
      enquiry,
      followUp: enquiry.followUps[enquiry.followUps.length - 1],
    },
    201
  );
};
