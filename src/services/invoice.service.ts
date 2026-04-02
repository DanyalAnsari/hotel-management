import { Types } from "mongoose";
import { BookingModel, IBooking } from "@/models/bookings/bookings.model";
import {
  RestaurantSettingsModel,
  IRestaurantSettings,
} from "@/models/restaurant/restaurant-setting.model";
import {
  IBookingInvoice,
  IInvoiceRestaurant,
  IInvoiceCustomer,
  IInvoiceGst,
  IInvoiceTotals,
} from "@/models/bookings/payment/booking-invoice.model";
import { Errors } from "@/shared/errors/AppError";

// ═══════════════════════════════════════════════════════════════════════════════
// Invoice Generation & Formatting
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Generates next invoice number in format: INV-2026-XXXX
 * Uses atomic MongoDB counter incrementation.
 */
export async function generateInvoiceNumber(): Promise<string> {
  // Create collection if it doesn't exist
  const db = BookingModel.collection.conn;

  const result = await db
    .collection("counters")
    .findOneAndUpdate(
      { _id: "invoiceNumber" } as any,
      { $inc: { sequenceValue: 1 } },
      { upsert: true, returnDocument: "after" }
    );

  const sequenceValue = result?.value?.sequenceValue ?? 1;
  const year = new Date().getFullYear();
  const paddedNumber = String(sequenceValue).padStart(4, "0");

  return `INV-${year}-${paddedNumber}`;
}

/**
 * Converts amount to words in Indian numbering system.
 * Example: 1234567 => One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy
 */
export function amountToWords(amount: number): string {
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
  const teens = [
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];
  const scales = ["", "Thousand", "Lakh", "Crore"];

  if (amount === 0) return "Zero";

  const intPart = Math.floor(amount);
  const fractionalPart = Math.round((amount - intPart) * 100);

  let words = "";

  // Process with Indian numbering (groups of 2 from right, except first group of 3)
  // Process with Indian numbering (groups of 2 from right, except first group of 3)

  // Split into Indian groups
  const groups: number[] = [];
  let temp = intPart;
  while (temp > 0) {
    if (groups.length === 0) {
      groups.unshift(temp % 1000); // First group: ones, tens, hundreds
      temp = Math.floor(temp / 1000);
    } else {
      groups.unshift(temp % 100); // Subsequent groups: 2 digits each
      temp = Math.floor(temp / 100);
    }
  }

  // Convert each group to words
  for (let i = 0; i < groups.length; i++) {
    const groupValue = groups[i];
    if (groupValue === undefined || groupValue === 0) continue;

    const scaleIndex = groups.length - 1 - i;
    let groupWords = "";

    if (scaleIndex === 0 && groups.length > 1) {
      // First group (ones, tens, hundreds)
      const hundreds = Math.floor(groupValue / 100);
      const remainder = groupValue % 100;

      if (hundreds > 0) {
        groupWords += ones[hundreds]! + " Hundred";
      }

      if (remainder > 0) {
        if (hundreds > 0) groupWords += " ";
        if (remainder < 10) {
          groupWords += ones[remainder]!;
        } else if (remainder < 20) {
          groupWords += teens[remainder - 10]!;
        } else {
          const tenDigit = Math.floor(remainder / 10);
          const oneDigit = remainder % 10;
          groupWords += tens[tenDigit]!;
          if (oneDigit > 0) {
            groupWords += " " + ones[oneDigit]!;
          }
        }
      }
    } else {
      // Subsequent groups (2 digits max)
      if (groupValue < 10) {
        groupWords = ones[groupValue]!;
      } else if (groupValue < 20) {
        groupWords = teens[groupValue - 10]!;
      } else {
        const tenDigit = Math.floor(groupValue / 10);
        const oneDigit = groupValue % 10;
        groupWords = tens[tenDigit]!;
        if (oneDigit > 0) {
          groupWords += " " + ones[oneDigit]!;
        }
      }
    }

    if (groupWords) {
      if (words) words += " ";
      words += groupWords;
      if (scaleIndex > 0) {
        words += " " + scales[scaleIndex]!;
      }
    }
  }

  // Handle paise
  if (fractionalPart > 0) {
    words += " and " + fractionalPart + " Paise";
  }

  return words;
}

/**
 * Fetches restaurant settings singleton document.
 */
export async function fetchRestaurantSettings(): Promise<IRestaurantSettings> {
  const settings = await RestaurantSettingsModel.findById("singleton");
  if (!settings) {
    throw Errors.internal("Restaurant settings not configured");
  }
  return settings;
}

/**
 * Builds restaurant invoice details from settings.
 */
function buildInvoiceRestaurant(settings: IRestaurantSettings): IInvoiceRestaurant {
  const addressParts = [
    settings.address?.line1,
    settings.address?.city,
    settings.address?.state,
    settings.address?.pincode,
  ]
    .filter((p) => p)
    .join(", ");

  return {
    legalName: settings.legalName,
    gstin: settings.gstin,
    address: addressParts || undefined,
  };
}

/**
 * Builds customer invoice details from booking.
 */
function buildInvoiceCustomer(booking: IBooking): IInvoiceCustomer {
  return {
    name: booking.customerSnapshot?.fullName,
    address: booking.customerSnapshot?.email, // Using email as simple address placeholder
    gstin: null,
  };
}

/**
 * Builds GST breakdown from booking pricing.
 */
function buildInvoiceGst(
  booking: IBooking,
  settings: IRestaurantSettings
): IInvoiceGst | undefined {
  if (!booking.pricing?.gst) return undefined;

  const gstRate = settings.gst?.defaultRate ?? 18;

  return {
    rate: gstRate,
    cgstAmount: booking.pricing.gst.cgstAmount,
    sgstAmount: booking.pricing.gst.sgstAmount,
    igstAmount: booking.pricing.gst.igstAmount,
  };
}

/**
 * Builds invoice totals with amount in words.
 */
function buildInvoiceTotals(booking: IBooking): IInvoiceTotals {
  const grandTotal = booking.pricing?.grandTotal
    ? Number(booking.pricing.grandTotal.toString())
    : 0;

  return {
    taxableAmount: booking.pricing?.taxableAmount,
    gstAmount: booking.pricing?.gst ? booking.pricing.gst.totalGstAmount : undefined,
    grandTotal: booking.pricing?.grandTotal,
    amountInWords: amountToWords(grandTotal),
  };
}

/**
 * Creates or regenerates invoice for a booking.
 * If invoice already exists and regenerate is false, returns existing invoice.
 */
export async function buildAndSaveInvoice(
  bookingId: string | Types.ObjectId,
  booking: IBooking,
  regenerate: boolean = false
): Promise<IBookingInvoice> {
  // If invoice exists and not regenerating, return it
  if (booking.invoice && !regenerate) {
    return booking.invoice;
  }

  const settings = await fetchRestaurantSettings();
  const now = new Date();

  // Generate new invoice number only if creating new or regenerating
  const invoiceNumber =
    regenerate || !booking.invoice?.invoiceNumber
      ? await generateInvoiceNumber()
      : booking.invoice.invoiceNumber;

  const invoice: IBookingInvoice = {
    invoiceNumber,
    invoiceDate: now,
    placeOfSupplyStateCode: settings.address?.state?.substring(0, 2).toUpperCase(),
    restaurant: buildInvoiceRestaurant(settings),
    customer: buildInvoiceCustomer(booking),
    gst: buildInvoiceGst(booking, settings),
    totals: buildInvoiceTotals(booking),
  };

  // Save invoice atomically to booking
  const updatedBooking = await BookingModel.findByIdAndUpdate(
    bookingId,
    {
      $set: {
        invoice,
        updatedAt: now,
      },
    },
    { new: true }
  );

  if (!updatedBooking) {
    throw Errors.internal("Failed to save invoice to booking");
  }

  return invoice;
}
