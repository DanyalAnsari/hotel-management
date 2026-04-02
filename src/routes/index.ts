import { Router } from "express";
import availabilityRoutes from "./availability.routes";
import customerRoutes from "./customer.routes";
import enquiryRoutes from "./enquiry.routes";
import slotHoldsRoutes from "./slot-holds.routes";
import bookingsRoutes from "./bookings.routes";
import dashboardRoutes from "./dashboard.routes";
import reportsRoutes from "./reports.routes";
import hallsRoutes from "./halls.routes";
import packagesRoutes from "./packages.routes";
import menuItemsRoutes from "./menu-items.routes";
import addOnsRoutes from "./add-ons.routes";
import pricingRulesRoutes from "./pricing-rules.routes";
import cancellationPoliciesRoutes from "./cancellation-policies.routes";
import settingsRoutes from "./settings.routes";
import usersRoutes from "./users.routes";

const router = Router();

// API routes
router.use("/customers", customerRoutes);
router.use("/availability", availabilityRoutes);
router.use("/enquiries", enquiryRoutes);
router.use("/slot-holds", slotHoldsRoutes);
router.use("/bookings", bookingsRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/reports", reportsRoutes);

// Admin Routes
router.use("/halls", hallsRoutes);
router.use("/packages", packagesRoutes);
router.use("/menu-items", menuItemsRoutes);
router.use("/add-ons", addOnsRoutes);
router.use("/pricing-rules", pricingRulesRoutes);
router.use("/cancellation-policies", cancellationPoliciesRoutes);
router.use("/settings", settingsRoutes);
router.use("/users", usersRoutes);

// Health check
router.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Server is running",
    timestamp: new Date().toISOString(),
  });
});

export default router;
