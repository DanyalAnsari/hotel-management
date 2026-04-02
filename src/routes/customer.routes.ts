import { Router } from "express";
import * as customerController from "@/controllers/user/customer.controller";

const router = Router();

// Search customers by phone, email, or name
router.get("/search", customerController.searchCustomersHandler);

// Create a new customer
router.post("/", customerController.createCustomer);

export default router;
