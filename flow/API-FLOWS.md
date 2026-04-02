# Shine Banquet API Flows

Complete documentation of all API flows implemented in the Shine Banquet Hotel backend.

---

## Table of Contents

1. [Availability Management](#flow-a-availability-check)
2. [Enquiry → Hold → Booking](#flow-b-enquiry--hold--booking)
3. [Pricing Calculation](#flow-c-pricing-calculation-engine)
4. [Payment Recording](#flow-d-payment-recording)
5. [Invoice Generation](#flow-e-invoice-generation)
6. [Cancellation + Refund](#flow-f-cancellation--refund)
7. [Menu Selection & Locking](#flow-g-menu-selection--locking)
8. [Booking Modifications](#flow-h-booking-modifications)
9. [Block/Unblock Slots](#flow-i-blockunblock-slots)
10. [Dashboard & Search](#flow-j-dashboard--search)
11. [Reports](#flow-k-reports)
12. [Admin CRUD](#flow-l-admin-crud)
13. [State Machine](#state-machine-booking-status-transitions)
14. [Edge Cases](#edge-cases)

---

## Flow A: Availability Check

### A1. Single Slot Check

```
ENDPOINT: GET /api/availability/check
INPUT: { hallId, eventDate, slotCode }

STEP 1 — Input Validation
  ├─ hallId: valid ObjectId, required
  ├─ eventDate: valid date, required, normalized to midnight UTC
  ├─ slotCode: non-empty string, required
  └─ eventDate ≥ today (reject past dates)

STEP 2 — Hall Validation
  const hall = await HallModel.findOne({ _id: hallId, isActive: true })
  ├─ If not found → 404 "Hall not found or inactive"
  └─ If slotCode not in hall.slotDefinitions[].code → 400 "Invalid slot"

STEP 3 — Build Conflict List
  Read hall.slotDefinitions, find the entry matching slotCode
  conflictingSlots = [slotCode, ...slot.conflictsWith]

  Example:
    slotCode = "EVENING"
    slot.conflictsWith = ["FULL_DAY"]
    conflictingSlots = ["EVENING", "FULL_DAY"]

STEP 4 — Check Bookings
  const blocking = await BookingModel.findOne({
    hallId,
    eventDate,
    slotCode: { $in: conflictingSlots },
    status: { $in: ["CONFIRMED", "BLOCKED"] }
  }).lean()

  If found → { available: false, reason: "BOOKED", bookedBy: blocking.bookingNumber }

STEP 5 — Check Holds
  const hold = await SlotHoldModel.findOne({
    hallId,
    eventDate,
    slotCode: { $in: conflictingSlots },
    status: "HOLD",
    expiresAt: { $gt: new Date() }
  }).lean()

  If found → { available: false, reason: "HELD", heldUntil: hold.expiresAt }

STEP 6 — Return
  { available: true, reason: null }
```

### A2. Calendar / Monthly View

```
ENDPOINT: GET /api/availability/calendar
INPUT: { hallId, month, year }

STEP 1 — Validate hall exists + active

STEP 2 — Build date range
  startDate = first day of month, midnight
  endDate   = last day of month, 23:59:59

STEP 3 — Fetch all bookings in range
  const bookings = await BookingModel.find({
    hallId,
    eventDate: { $gte: startDate, $lte: endDate },
    status: { $in: ["CONFIRMED", "BLOCKED"] }
  }).select("eventDate slotCode status bookingNumber").lean()

STEP 4 — Fetch all active holds in range
  const holds = await SlotHoldModel.find({
    hallId,
    eventDate: { $gte: startDate, $lte: endDate },
    status: "HOLD",
    expiresAt: { $gt: new Date() }
  }).select("eventDate slotCode expiresAt").lean()

STEP 5 — Build availability map
  For each day in the month:
    For each slotDefinition in hall.slotDefinitions:
      Check if this slot OR any of its conflictsWith are
      present in bookings or holds for this day.

      Mark as: "AVAILABLE" | "BOOKED" | "HELD" | "BLOCKED"

STEP 6 — Return
  {
    hallId,
    hallName: "Royal Banquet Hall",
    month: 3, year: 2026,
    slots: [
      {
        date: "2026-03-01",
        availability: {
          MORNING:  { status: "AVAILABLE" },
          EVENING:  { status: "BOOKED", bookingNumber: "BKT-2026-0001" },
          FULL_DAY: { status: "UNAVAILABLE", reason: "EVENING is booked" }
        }
      },
      ...
    ]
  }
```

### A3. Multi-Hall View (Dashboard)

```
ENDPOINT: GET /api/availability/all-halls
INPUT: { date } (single date)

STEP 1 — Fetch all active halls
STEP 2 — Fetch all bookings + holds for that date across all halls
STEP 3 — Build grid:

  {
    date: "2026-03-10",
    halls: [
      {
        hallId, hallName: "Royal Banquet Hall",
        slots: {
          MORNING:  "AVAILABLE",
          EVENING:  "BOOKED",
          FULL_DAY: "UNAVAILABLE"
        }
      },
      {
        hallId, hallName: "Garden Hall",
        slots: {
          MORNING: "AVAILABLE",
          EVENING: "AVAILABLE",
          FULL_DAY: "AVAILABLE"
        }
      }
    ]
  }
```

---

## Flow B: Enquiry → Hold → Booking

### B1. Customer Search / Creation

```
ENDPOINT: POST /api/customers/search
INPUT: { phone?, name?, email? }

STEP 1 — Search Strategy
  if phone provided:
    find by "phones.number" = phone
  else if email provided:
    find by email (case-insensitive)
  else if name provided:
    find by fullName (regex, case-insensitive)

STEP 2 — Return matches (array, could be empty)

---

ENDPOINT: POST /api/customers
INPUT: {
  fullName,
  phones: [{ type, countryCode, number, primary }],
  email?,
  address?: { line1, city, state, pincode },
  preferredLanguage?,
  source
}

STEP 1 — Validate
  ├─ fullName required, non-empty
  ├─ At least one phone number required
  ├─ phone.number: validate format (10 digits for India)
  └─ email: validate format if provided

STEP 2 — Check for duplicates
  Search by primary phone number
  If exact match found → return 409 "Customer already exists"
    with existing customer data (let UI decide: use existing or update)

STEP 3 — Create customer
  totalBookings: 0
  totalRevenue: 0
  lastBookingDate: null
  createdBy / updatedBy = current user

STEP 4 — Return created customer
```

### B2. Create Enquiry

```
ENDPOINT: POST /api/enquiries
INPUT: {
  customerId?,
  customerSnapshot: { fullName, phone },
  hallId?,
  eventDate?,
  slotCode?,
  expectedGuests?,
  occasionType?,
  preferredPackageId?,
  notes?,
  source
}

STEP 1 — Validate
  ├─ If customerId → verify customer exists
  ├─ If hallId → verify hall exists + active
  ├─ If slotCode + hallId → verify slot valid for hall
  ├─ If preferredPackageId → verify package exists + active
  ├─ source: required, one of WALK_IN | PHONE | WHATSAPP | WEBSITE | OTHER
  └─ customerSnapshot.fullName OR customerId required (at least one)

STEP 2 — If customerId provided but no customerSnapshot
  Auto-populate snapshot from customer record:
    customerSnapshot = {
      fullName: customer.fullName,
      phone: customer.phones.find(p => p.primary)?.number
    }

STEP 3 — Soft availability check (non-blocking)
  If hallId + eventDate + slotCode all provided:
    Run checkSlotAvailability()
    Attach result as info field (don't reject enquiry if unavailable)
    availabilityNote = "Slot is currently available" or
                       "Slot is currently booked — suggest alternate"

STEP 4 — Create enquiry
  {
    ...input,
    status: "OPEN",
    convertedBookingId: null,
    followUps: [],
    createdAt: now,
    updatedAt: now,
    createdBy: currentUser,
    updatedBy: currentUser
  }

STEP 5 — Return enquiry + availability note
```

### B3. Update Enquiry / Follow-Up

```
ENDPOINT: PATCH /api/enquiries/:id
INPUT: { status?, notes?, hallId?, eventDate?, slotCode?, expectedGuests? }

STEP 1 — Validate
  ├─ Enquiry exists
  ├─ Current status not CONVERTED or DROPPED (can't edit closed enquiries)
  └─ If changing hallId/eventDate/slotCode → re-run soft availability check

STEP 2 — Update fields + updatedAt + updatedBy

---

ENDPOINT: POST /api/enquiries/:id/follow-ups
INPUT: {
  method: "PHONE" | "WHATSAPP" | "EMAIL",
  outcome: "NO_ANSWER" | "INTERESTED" | "NOT_INTERESTED" | "CALLBACK",
  notes?
}

STEP 1 — Validate enquiry exists, not CONVERTED/DROPPED

STEP 2 — Push to followUps array:
  {
    contactedAt: now,
    contactedBy: currentUser,
    method,
    outcome,
    notes
  }

STEP 3 — If outcome === "NOT_INTERESTED"
  Optionally auto-update enquiry status → "DROPPED"

STEP 4 — If outcome === "INTERESTED"
  Update enquiry status → "FOLLOW_UP"

STEP 5 — Update updatedAt, updatedBy
```

### B4. Place Hold

```
ENDPOINT: POST /api/slot-holds
INPUT: {
  hallId,
  eventDate,
  slotCode,
  customerId,
  enquiryId?
}

STEP 1 — Validate
  ├─ Hall exists + active
  ├─ slotCode valid for hall
  ├─ eventDate ≥ today
  ├─ Customer exists
  └─ If enquiryId → enquiry exists, status IN [OPEN, FOLLOW_UP]

STEP 2 — Strict availability check
  const availability = await checkSlotAvailability(hallId, eventDate, slotCode)
  If not available → 409 "Slot unavailable" with reason

STEP 3 — Get hold duration from settings
  const settings = await RestaurantSettingsModel.findById("singleton")
  const holdMinutes = settings.bookingSettings.holdDurationMinutes ?? 15

STEP 4 — Create slot hold
  {
    hallId,
    eventDate,
    slotCode,
    customerId,
    status: "HOLD",
    createdAt: now,
    expiresAt: now + holdMinutes,
    createdBy: currentUser
  }

  ⚠️ CATCH duplicate key error from unique partial index
     → 409 "Slot was just held by someone else"

STEP 5 — If enquiryId provided
  Update enquiry status → "FOLLOW_UP" (if currently OPEN)

STEP 6 — Return hold with expiresAt
  { holdId, expiresAt, holdMinutes }
```

### B5. Create Booking

```
ENDPOINT: POST /api/bookings
INPUT: {
  enquiryId?,
  slotHoldId?,
  customerId,
  hallId,
  eventDate,
  slotCode,
  expectedGuests,
  occasionType?,
  packageId,
  addOnSelections?: [{ addOnId, quantity }],
  specialRequests?,
  internalNotes?
}

STEP 1 — Validate Core Inputs
  ├─ customerId → customer exists
  ├─ hallId → hall exists + active
  ├─ slotCode → valid for this hall
  ├─ eventDate → ≥ today, normalized to midnight
  └─ expectedGuests → positive number

STEP 2 — Validate Package
  const pkg = await PackageModel.findOne({ _id: packageId, isActive: true })
  ├─ Not found → 404 "Package not found or inactive"
  ├─ pkg.hallIds.length > 0 AND hallId NOT in pkg.hallIds
  │     → 400 "Package not available for this hall"
  ├─ eventDate < pkg.activeFrom OR eventDate > pkg.activeTo
  │     → 400 "Package not available for this date"
  ├─ expectedGuests < pkg.minGuests
  │     → 400 "Minimum {minGuests} guests required for this package"
  └─ expectedGuests > pkg.maxGuests
       → 400 "Maximum {maxGuests} guests allowed for this package"

STEP 3 — Validate Add-Ons
  For each { addOnId, quantity } in addOnSelections:
    const addOn = await AddOnModel.findOne({ _id: addOnId, isActive: true })
    ├─ Not found → 404 "Add-on {addOnId} not found"
    ├─ addOn.hallIds.length > 0 AND hallId NOT in addOn.hallIds
    │     → 400 "Add-on not available for this hall"
    └─ quantity ≤ 0 → 400 "Invalid quantity"

STEP 4 — Check Availability (STRICT)
  if slotHoldId provided:
    const hold = await SlotHoldModel.findOne({
      _id: slotHoldId,
      status: "HOLD",
      expiresAt: { $gt: new Date() }
    })
    ├─ Not found → 400 "Hold expired or invalid"
    ├─ hold.hallId !== hallId OR hold.eventDate !== eventDate
    │   OR hold.slotCode !== slotCode
    │     → 400 "Hold does not match booking details"
    └─ Valid hold → skip availability check (user owns the slot)

  else:
    const availability = checkSlotAvailability(hallId, eventDate, slotCode)
    If not available → 409 "Slot unavailable"

STEP 5 — Build Snapshots
  Customer, Hall, Package, Add-ons snapshots (full documentation in source)

STEP 6 — Calculate Pricing
  const pricing = calculateBookingPricing({
    pkg: packageSnapshot,
    addOns: addOnsSnapshot,
    expectedGuests,
    hallId,
    slotCode,
    eventDate,
    extraMenuChargePerPlate: 0
  })

STEP 7 — Generate Booking Number
  const bookingNumber = await generateBookingNumber()
  → "BKT-2026-0042"

STEP 8 — Create Booking Document
  See Flow C for pricing details

STEP 9 — Clean Up Hold
  if slotHoldId:
    await SlotHoldModel.updateOne(
      { _id: slotHoldId },
      { status: "CONFIRMED" }
    )

STEP 10 — Update Enquiry
  if enquiryId:
    await EnquiryModel.updateOne(
      { _id: enquiryId },
      { status: "CONVERTED", convertedBookingId: booking._id }
    )

STEP 11 — Return booking
```

---

## Flow C: Pricing Calculation Engine

```
FUNCTION: calculateBookingPricing(input)

INPUT: {
  pkg,                    // package snapshot
  addOns,                 // add-ons snapshot array
  expectedGuests,
  hallId,
  slotCode,
  eventDate,
  extraMenuChargePerPlate // 0 initially, updated after menu selection
}

STEP 1 — Determine billable guest count
  guestCount = Math.max(expectedGuests, pkg.minGuests)

STEP 2 — Calculate package base
  if pkg.pricingType === "PER_PLATE":
    packageBase = pkg.perPlatePrice × guestCount
  else:
    packageBase = pkg.fixedPrice

STEP 3 — Calculate add-ons total
  addOnsTotal = Σ(addOn.totalPrice for each addOn in addOns)

STEP 4 — Apply pricing rules
  Fetch applicable rules by hall, slot, date range, day of week
  Apply surcharges/discounts (PERCENT_MARKUP, FLAT_SURCHARGE, FLAT_DISCOUNT)

STEP 5 — Build line items
  PACKAGE_BASE, ADD_ON, EXTRA_MENU, PRICING_RULE line items

STEP 6 — Calculate GST
  gstRate = pkg.gstRate ?? settings.gst.defaultRate
  cgstRate = gstRate / 2
  sgstRate = gstRate / 2
  totalGstAmount = cgstAmount + sgstAmount + igstAmount

STEP 7 — Grand total
  grandTotal = taxableAmount + totalGstAmount

RETURN:
{
  currency: "INR",
  guestCountForBilling: guestCount,
  lineItems,
  baseAmount,
  discountAmount,
  taxableAmount,
  gst: { rate, cgstRate, sgstRate, cgstAmount, sgstAmount, igstAmount, totalGstAmount },
  grandTotal,
  amountRounded
}
```

---

## Flow D: Payment Recording

```
ENDPOINT: POST /api/bookings/:bookingId/payments
INPUT: {
  type: "ADVANCE" | "FINAL" | "REFUND",
  method: "UPI" | "CASH" | "CARD" | "NEFT" | "CHEQUE",
  amount,
  paymentDate,
  referenceNumber?,
  gateway?: { provider?, transactionId?, upi?: { vpa?, utr? } }
}

STEP 1 — Validate Booking
  ├─ Not found → 404
  ├─ booking.status === "CANCELLED" → 400
  └─ booking.status === "COMPLETED" AND type !== "REFUND" → 400

STEP 2 — Validate Payment
  ├─ amount > 0
  ├─ For ADVANCE/FINAL: amount ≤ balanceDue
  ├─ For REFUND: amount ≤ totalPaid - totalRefunded
  └─ paymentDate ≤ now

STEP 3 — Check for duplicate UTR / reference number

STEP 4 — Create payment entry

STEP 5 — Update booking atomically
  Update paymentSummary (totalPaid, totalRefunded, balanceDue)

STEP 6 — Status Transition
  If PENDING_ADVANCE AND advance >= required% → transition to CONFIRMED

STEP 7 — Return updated booking
```

---

## Flow E: Invoice Generation

```
ENDPOINT: POST /api/bookings/:bookingId/invoice
INPUT: {} (or { regenerate: true })

STEP 1 — Validate
  ├─ Not found → 404
  ├─ Status not CONFIRMED/COMPLETED → 400
  ├─ Invoice exists AND regenerate !== true → 400
  └─ pricing must exist

STEP 2 — Generate invoice number
  Use atomic counter → "INV-2026-0042"

STEP 3 — Fetch restaurant settings

STEP 4 — Build invoice object
  invoice = {
    invoiceNumber, invoiceDate,
    placeOfSupplyStateCode,
    restaurant: { legalName, gstin, address },
    customer: { name, address, gstin },
    gst: { rate, cgstAmount, sgstAmount, igstAmount },
    totals: { taxableAmount, gstAmount, grandTotal, amountInWords }
  }

STEP 5 — Save to booking

STEP 6 — Return invoice data
```

---

## Flow F: Cancellation + Refund

```
ENDPOINT: POST /api/bookings/:bookingId/cancel
INPUT: { reason: string }

STEP 1 — Validate
  ├─ Not found → 404
  ├─ Status CANCELLED/COMPLETED → 400
  └─ Already cancelled → 400

STEP 2 — Determine cancellation policy
  Use hall's defaultCancellationPolicyId or find specific policy

STEP 3 — Calculate refund
  daysBefore = (eventDate - now) in days
  Find matching rule by daysBefore DESC
  refundPercent = rule.refundPercent
  refundAmount = eligibleForRefund × (refundPercent / 100)

STEP 4 — Preview mode
  If { preview: true } → return calculation without applying

STEP 5 — Apply cancellation
  Update booking status to CANCELLED
  Save cancellation details (reason, policy snapshot, refundAmount)

STEP 6 — Auto-create refund payment
  If refundAmount > 0 → record REFUND payment

STEP 7 — Slot is now free
  No separate action needed (unique index covers CONFIRMED/BLOCKED only)

STEP 8 — Return cancellation summary
```

---

## State Machine: Booking Status Transitions

```
                    ┌─────────────────┐
                    │      NULL       │
                    │  (no booking)   │
                    └────────┬────────┘
                             │ create booking
                             ▼
                    ┌─────────────────┐
          ┌────────│ PENDING_ADVANCE  │────────┐
          │        └────────┬────────┘        │
          │                 │ advance paid     │ cancel
          │                 │ (≥ required %)   │
          │                 ▼                  │
          │        ┌─────────────────┐        │
          │  ┌─────│   CONFIRMED     │─────┐  │
          │  │     └────────┬────────┘     │  │
          │  │              │ event done    │  │
          │  │              │ + final pay   │  │
          │  │              ▼              │  │
          │  │     ┌─────────────────┐     │  │
          │  │     │   COMPLETED     │     │  │
          │  │     └─────────────────┘     │  │
          │  │                             │  │
          │  │          cancel             │  │
          │  │                             │  │
          │  │     ┌─────────────────┐     │  │
          │  └────►│   CANCELLED     │◄────┘  │
          │        └─────────────────┘        │
          └───────────────────────────────────┘

  BLOCKED (admin-created) is a separate entry point:
    Admin creates booking with status: BLOCKED
    Can only transition to: CANCELLED (unblock)
```

---

## Flow G: Menu Selection & Locking

### G1. Get Available Menu Items

```
ENDPOINT: GET /api/bookings/:bookingId/menu/available-items
INPUT: { courseType? }

STEP 1 — Validate booking exists, not CANCELLED/COMPLETED, menu not LOCKED

STEP 2 — Get package menu rules from original package

STEP 3 — Build query filters (vegOnly, allowedItemIds, disallowedItemIds)

STEP 4 — Fetch menu items grouped by courseType

STEP 5 — Return with package context (includedCount, extraChargePerPlate)
```

### G2. Save Menu Selection

```
ENDPOINT: POST /api/bookings/:bookingId/menu
INPUT: {
  items: [{ menuItemId, courseType }],
  action: "DRAFT" | "LOCK"
}

STEP 1 — Validate booking status and menu not already LOCKED

STEP 2 — Validate each menuItemId exists and is active

STEP 3 — Validate against package menu rules:
  ├─ Count per courseType ≤ includedCount (unless allowExtraItemsAtExtraCost)
  ├─ All items belong to allowed categories
  └─ Veg-only: reject non-veg items

STEP 4 — If action === "LOCK":
  ├─ Validate all required course types have at least 1 item
  ├─ Recalculate pricing with extraMenuChargePerPlate
  └─ Update menuSelection.status = "LOCKED", lockedAt = now

STEP 5 — Save selection and return updated booking
```

### G3. Get Menu Summary

```
ENDPOINT: GET /api/bookings/:bookingId/menu/summary

Returns current menu selection with:
- Items grouped by courseType
- Item counts per course
- Extra charges calculation
- Whether menu is locked
```

---

## Flow H: Booking Modifications

### H1. Modify Booking Details

```
ENDPOINT: PATCH /api/bookings/:id
INPUT: { expectedGuests?, occasionType?, specialRequests?, internalNotes? }

STEP 1 — Validate booking exists, not CANCELLED/COMPLETED

STEP 2 — Update fields

STEP 3 — If expectedGuests changed:
  ├─ Validate against package min/max guests
  ├─ Recalculate pricing
  ├─ If guests increased: may affect advance payment threshold

STEP 4 — Update statusHistory

STEP 5 — Return updated booking
```

### H2. Modify Date/Slot/Hall

```
ENDPOINT: POST /api/bookings/:id/modify
INPUT: { eventDate?, slotCode?, hallId? }

STEP 1 — Validate booking not CANCELLED/COMPLETED

STEP 2 — If hallId changed:
  ├─ Validate new hall exists + active
  ├─ Validate package valid for new hall
  └─ Re-validate add-ons for new hall

STEP 3 — If eventDate/slotCode changed:
  ├─ Check availability for new slot
  └─ Check for conflicting bookings

STEP 4 — Update snapshots (hall, package if needed)

STEP 5 — Recalculate pricing

STEP 6 — Update statusHistory

STEP 7 — Return updated booking
```

### H3. Modify Add-ons

```
ENDPOINT: POST /api/bookings/:id/add-ons
INPUT: { addOnSelections: [{ addOnId, quantity }] }

STEP 1 — Validate booking not CANCELLED/COMPLETED

STEP 2 — Validate add-ons exist, active, valid for booking's hall

STEP 3 — Update addOnsSnapshot

STEP 4 — Recalculate pricing

STEP 5 — Return updated booking
```

---

## Flow I: Block/Unblock Slots

### I1. Block Slot (Admin)

```
ENDPOINT: POST /api/admin/blocks
INPUT: {
  hallId,
  eventDate,
  slotCode,
  reason?
}

STEP 1 — Validate hall exists + active

STEP 2 — Check availability (must be AVAILABLE)

STEP 3 — Create booking with status: "BLOCKED"
  Same flow as regular booking creation, but:
  - No customer required
  - status = "BLOCKED"
  - No pricing calculated

STEP 4 — Return blocked booking
```

### I2. Unblock Slot

```
ENDPOINT: POST /api/admin/blocks/:id/unblock

STEP 1 — Validate booking exists with status: BLOCKED

STEP 2 — Update status to CANCELLED

STEP 3 — Slot becomes available immediately

STEP 4 — Return confirmation
```

---

## Flow J: Dashboard & Search

### J1. Dashboard Metrics

```
ENDPOINT: GET /api/dashboard
INPUT: { startDate?, endDate? }

Returns:
- totalBookings, confirmedBookings, pendingBookings
- totalRevenue, pendingPayments
- upcomingEvents (next 7 days)
- conversionRate (enquiries → bookings)
- revenueByHall, revenueByDay
```

### J2. Search

```
ENDPOINT: GET /api/dashboard/search
INPUT: { q, type? }

Search across:
- Bookings (bookingNumber, customer name/phone)
- Customers (name, phone, email)
- Enquiries (customer name/phone)

Returns paginated results with type indicators
```

---

## Flow K: Reports

### K1. Revenue Report

```
ENDPOINT: GET /api/reports/revenue
INPUT: { startDate, endDate, hallId?, groupBy? }

Returns:
- Total revenue
- Revenue by hall
- Revenue by day/week/month
- Average booking value
```

### K2. Payments Report

```
ENDPOINT: GET /api/reports/payments
INPUT: { startDate, endDate, type? }

Returns:
- Advance payments received
- Final payments received
- Refunds issued
- Payment methods breakdown
```

### K3. Bookings Report

```
ENDPOINT: GET /api/reports/bookings
INPUT: { startDate, endDate, status?, hallId? }

Returns:
- Booking count by status
- Bookings by hall
- Bookings by day
- Cancellation rate
```

---

## Flow L: Admin CRUD

### Standard CRUD Operations

| Entity | Create | Read | Update | Delete |
|--------|--------|------|--------|--------|
| Halls | POST /api/halls | GET /api/halls | PATCH /api/halls/:id | DELETE /api/halls/:id |
| Packages | POST /api/packages | GET /api/packages | PATCH /api/packages/:id | DELETE /api/packages/:id |
| Menu Items | POST /api/menu-items | GET /api/menu-items | PATCH /api/menu-items/:id | DELETE /api/menu-items/:id |
| Add-ons | POST /api/add-ons | GET /api/add-ons | PATCH /api/add-ons/:id | DELETE /api/add-ons/:id |
| Pricing Rules | POST /api/pricing-rules | GET /api/pricing-rules | PATCH /api/pricing-rules/:id | DELETE /api/pricing-rules/:id |
| Cancellation Policies | POST /api/cancellation-policies | GET /api/cancellation-policies | PATCH /api/cancellation-policies/:id | DELETE /api/cancellation-policies/:id |
| Settings | - | GET /api/settings | PATCH /api/settings | - |
| Users | POST /api/users | GET /api/users | PATCH /api/users/:id | DELETE /api/users/:id |

### Common Patterns

**Create**: Validate input → Check for duplicates → Create document → Return created

**Read**: Build query from filters → Apply pagination → Return results

**Update**: Validate ID exists → Validate input → Check for conflicts → Update → Return updated

**Delete**: Validate ID exists → Check for dependencies → Soft delete (isActive: false) → Return confirmation

---

## Edge Cases

### Availability & Conflicts

1. **Race condition on hold creation** - Handle duplicate key error, show "just held" message
2. **Race condition on booking** - Catch duplicate key error on unique index
3. **Hold expires during checkout** - Re-validate availability before booking
4. **Package deactivated after enquiry** - Allow conversion with original package snapshot
5. **Hall deactivated after booking** - Keep booking valid, prevent new bookings

### Pricing

1. **Pricing rule expires during booking** - Use rule that was active at creation time
2. **GST rate changes mid-booking** - Use rate from booking creation time
3. **Guest count exceeds package max** - Reject or offer upgrade

### Payments

1. **Payment exceeds balance** - Reject with clear error
2. **Duplicate UTR** - Detect and warn
3. **Refund exceeds paid amount** - Validate before processing

### Cancellations

1. **Booking cancelled after invoice** - Allow but flag for credit note
2. **Refund fails** - Log failure, notify admin, manual follow-up
3. **No cancellation policy** - Use default 0% refund or reject

### Menu

1. **Package deactivated after booking** - Use original menuRules snapshot
2. **Menu item deactivated after selection** - Keep selection valid
3. **Veg-only package, non-veg in selection** - Validate on lock

---

## Validation Rules Summary

| Field | Rules |
|-------|-------|
| `eventDate` | Must be today or future, valid date format |
| `expectedGuests` | Positive integer, within package min/max |
| `slotCode` | Must exist in hall's slotDefinitions |
| `phone.number` | 10 digits (India), required for customer |
| `email` | Valid email format if provided |
| `amount` | Positive number, <= balance due for payments |
| `paymentDate` | Cannot be future date |
| `referenceNumber` | Must be unique within booking |

---

## Quick Reference

### Booking Status Values

- `PENDING_ADVANCE` - Created, awaiting advance payment
- `CONFIRMED` - Advance paid, booking confirmed
- `BLOCKED` - Blocked by admin (not a real booking)
- `COMPLETED` - Event done, all payments received
- `CANCELLED` - Cancelled (by customer or unblock)

### Enquiry Status Values

- `OPEN` - New, no follow-up yet
- `FOLLOW_UP` - Contacted, awaiting response
- `CONVERTED` - Converted to booking
- `DROPPED` - Lead lost/not interested

### Slot Codes

- `MORNING` - Morning slot (typically 8AM-3PM)
- `EVENING` - Evening slot (typically 4PM-11PM)
- `FULL_DAY` - Entire day (conflicts with both MORNING and EVENING)

### Payment Types

- `ADVANCE` - Initial payment to confirm booking
- `FINAL` - Final settlement before event
- `REFUND` - Refund to customer

### Payment Methods

- `UPI` - UPI transfer (with VPA/UTR)
- `CASH` - Cash payment
- `CARD` - Card payment
- `NEFT` - Bank transfer
- `CHEQUE` - Cheque payment