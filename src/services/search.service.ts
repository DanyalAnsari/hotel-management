import { BookingModel } from "@/models/bookings/bookings.model";
import { CustomerModel } from "@/models/users/customer.model";
import { RestaurantSettingsModel } from "@/models/restaurant/restaurant-setting.model";
import { Errors } from "@/shared/errors/AppError";

// ═══════════════════════════════════════════════════════════════════════════════
// J2 — Search Bookings (Paginated)
// ═══════════════════════════════════════════════════════════════════════════════

interface ISearchBookingsInput {
  q?: string;
  status?: string;
  hallId?: string;
  fromDate?: string;
  toDate?: string;
  page: number;
  limit: number;
}

export async function searchBookings(input: ISearchBookingsInput) {
  const { q, status, hallId, fromDate, toDate, page, limit } = input;

  const filter: any = {};

  // Text search across booking number, customer snapshot name, customer snapshot phone
  if (q) {
    filter.$or = [
      { bookingNumber: { $regex: q, $options: "i" } },
      { "customerSnapshot.fullName": { $regex: q, $options: "i" } },
      { "customerSnapshot.phone": { $regex: q, $options: "i" } },
    ];
  }

  if (status) filter.status = status;
  if (hallId) filter.hallId = hallId;
  if (fromDate || toDate) {
    filter.eventDate = {};
    if (fromDate) filter.eventDate.$gte = new Date(fromDate);
    if (toDate) filter.eventDate.$lte = new Date(toDate);
  }

  const skip = (page - 1) * limit;

  const [bookings, total] = await Promise.all([
    BookingModel.find(filter)
      .select(
        "bookingNumber customerSnapshot hallSnapshot eventDate slotCode expectedGuests status pricing.grandTotal paymentSummary.balanceDue createdAt"
      )
      .sort({ eventDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    BookingModel.countDocuments(filter),
  ]);

  return {
    bookings,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasMore: page * limit < total,
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// J3 — Search Customers (Paginated)
// ═══════════════════════════════════════════════════════════════════════════════

interface ISearchCustomersInput {
  q?: string; // email | phone | full name
  page: number;
  limit: number;
}

export async function searchCustomers(input: ISearchCustomersInput) {
  const { q, page, limit } = input;

  const filter: any = {};
  if (q) {
    filter.$or = [
      { fullName: { $regex: q, $options: "i" } },
      { "phones.number": { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } },
    ];
  }

  const skip = (page - 1) * limit;

  const [customers, total] = await Promise.all([
    CustomerModel.find(filter).sort({ fullName: 1 }).skip(skip).limit(limit).lean(),
    CustomerModel.countDocuments(filter),
  ]);

  // Enrich with booking count
  const customerIds = customers.map((c) => c._id);
  const bookingCounts = await BookingModel.aggregate([
    { $match: { customerId: { $in: customerIds }, status: { $nin: ["CANCELLED"] } } },
    { $group: { _id: "$customerId", count: { $sum: 1 } } },
  ]);

  const countMap = new Map(
    bookingCounts.map((bc: { _id: string; count: number }) => [bc._id.toString(), bc.count])
  );

  const enriched = customers.map((c) => ({
    ...c,
    bookingCount: countMap.get(c._id.toString()) ?? 0,
  }));

  return {
    customers: enriched,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasMore: page * limit < total,
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// J4 — Single Booking Detail (with computed fields)
// ═══════════════════════════════════════════════════════════════════════════════

export async function getBookingDetail(bookingId: string) {
  const booking = await BookingModel.findById(bookingId).lean();
  if (!booking) throw Errors.notFound("Booking not found");

  // Computed fields
  const now = new Date();
  const eventDate = new Date(booking.eventDate);
  const timeDiff = eventDate.getTime() - now.getTime();
  const daysUntilEvent = Math.ceil(timeDiff / (1000 * 60 * 60 * 24));

  // Menu lock deadline
  const settings = await RestaurantSettingsModel.findById("singleton");
  const lockDays = settings?.bookingSettings?.menuLockDaysBeforeEvent ?? 7;
  const menuLockDeadline = new Date(eventDate);
  menuLockDeadline.setDate(menuLockDeadline.getDate() - lockDays);

  // Payment status
  const grandTotal = booking.pricing?.grandTotal
    ? Number(booking.pricing.grandTotal.toString())
    : 0;
  const totalPaid = booking.paymentSummary?.totalPaid
    ? Number(booking.paymentSummary.totalPaid.toString())
    : 0;
  const balanceDue = booking.paymentSummary?.balanceDue
    ? Number(booking.paymentSummary.balanceDue.toString())
    : grandTotal - totalPaid;

  let paymentStatus: string;
  if (totalPaid === 0) paymentStatus = "UNPAID";
  else if (balanceDue <= 0) paymentStatus = "FULLY_PAID";
  else paymentStatus = "PARTIALLY_PAID";

  return {
    ...booking,
    computed: {
      daysUntilEvent,
      isUpcoming: daysUntilEvent > 0,
      menuLockDeadline,
      isMenuLockDeadlinePassed: now > menuLockDeadline,
      paymentStatus,
      grandTotal,
      totalPaid,
      balanceDue,
    },
  };
}
