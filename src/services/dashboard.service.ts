import { BookingModel } from "@/models/bookings/bookings.model";
import { RestaurantSettingsModel } from "@/models/restaurant/restaurant-setting.model";

// ═══════════════════════════════════════════════════════════════════════════════
// J1 — Manager Dashboard
// ═══════════════════════════════════════════════════════════════════════════════

export async function getDashboardData() {
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(now);
  todayEnd.setHours(23, 59, 59, 999);

  const settings = await RestaurantSettingsModel.findById("singleton");
  const lockDays = settings?.bookingSettings?.menuLockDaysBeforeEvent ?? 7;

  // Run all dashboard queries in parallel
  const [
    todaysBookings,
    pendingAdvance,
    upcomingNext7Days,
    openEnquiriesCount,
    unlockedMenusNearDeadline,
    monthlyStats,
    recentCancellations,
  ] = await Promise.all([
    // Today's bookings
    BookingModel.find({
      eventDate: { $gte: todayStart, $lte: todayEnd },
      status: { $in: ["CONFIRMED", "BLOCKED"] },
    })
      .select("bookingNumber customerSnapshot hallSnapshot slotCode status")
      .lean(),

    // Pending advance payments
    BookingModel.find({ status: "PENDING_ADVANCE" })
      .select(
        "bookingNumber customerSnapshot eventDate pricing.grandTotal paymentSummary.totalPaid paymentSummary.balanceDue createdAt"
      )
      .sort({ createdAt: 1 })
      .limit(20)
      .lean(),

    // Upcoming bookings (next 7 days)
    BookingModel.countDocuments({
      eventDate: {
        $gte: todayStart,
        $lte: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
      },
      status: "CONFIRMED",
    }),

    // Open enquiries — count from bookings with DRAFT status
    BookingModel.countDocuments({ status: "DRAFT" }),

    // Menus needing attention: FINALIZED but not LOCKED for events within lockDays
    BookingModel.find({
      status: "CONFIRMED",
      "menuSelection.status": { $in: ["DRAFT", "FINALIZED"] },
      eventDate: {
        $lte: new Date(now.getTime() + lockDays * 24 * 60 * 60 * 1000),
      },
    })
      .select("bookingNumber customerSnapshot eventDate menuSelection.status")
      .lean(),

    // Monthly aggregation (current month)
    BookingModel.aggregate([
      {
        $match: {
          eventDate: {
            $gte: new Date(now.getFullYear(), now.getMonth(), 1),
            $lte: new Date(now.getFullYear(), now.getMonth() + 1, 0),
          },
          status: { $in: ["CONFIRMED", "COMPLETED"] },
        },
      },
      {
        $group: {
          _id: null,
          totalBookings: { $sum: 1 },
          totalRevenue: { $sum: { $toDouble: "$pricing.grandTotal" } },
          totalCollected: { $sum: { $toDouble: "$paymentSummary.totalPaid" } },
        },
      },
    ]),

    // Recent cancellations (last 7 days)
    BookingModel.find({
      status: "CANCELLED",
      updatedAt: { $gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) },
    })
      .select(
        "bookingNumber customerSnapshot eventDate cancellation.reason cancellation.refundAmount"
      )
      .sort({ updatedAt: -1 })
      .limit(10)
      .lean(),
  ]);

  const monthStats = monthlyStats[0] ?? {
    totalBookings: 0,
    totalRevenue: 0,
    totalCollected: 0,
  };

  return {
    today: {
      bookings: todaysBookings,
      count: todaysBookings.length,
    },
    alerts: {
      pendingAdvance: {
        bookings: pendingAdvance,
        count: pendingAdvance.length,
      },
      unlockedMenus: {
        bookings: unlockedMenusNearDeadline,
        count: unlockedMenusNearDeadline.length,
      },
      openEnquiries: openEnquiriesCount,
    },
    upcoming: {
      next7Days: upcomingNext7Days,
    },
    monthlyQuickStats: {
      totalBookings: monthStats.totalBookings,
      totalRevenue: monthStats.totalRevenue,
      totalCollected: monthStats.totalCollected,
      outstandingBalance: monthStats.totalRevenue - monthStats.totalCollected,
    },
    recentCancellations,
  };
}
