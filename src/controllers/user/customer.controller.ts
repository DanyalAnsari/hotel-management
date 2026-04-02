import { Request, Response } from "express";
import { validateAsync } from "@/shared/validations";
import { createCustomerSchema } from "@/shared/validations/schemas/customer.schema";
import { searchCustomersQuerySchema } from "@/shared/validations/schemas/dashboard.schema";
import { searchCustomers as searchCustomersService } from "@/services/search.service";
import { CustomerModel } from "@/models/users/customer.model";
import { Errors } from "@/shared/errors/AppError";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { z } from "zod";

const searchQuerySchema = z.object({
  query: searchCustomersQuerySchema,
});

/**
 *  Paginated Customer Search (GET) - for ADMIN DASHBOARD
 */
export const searchCustomersHandler = async (req: Request, res: Response) => {
  const { query } = await validateAsync(searchQuerySchema, req);
  const result = await searchCustomersService(query);
  return ResponseFormatter.success(res, "Customers search results", result);
};

/**
 * Create a new customer.
 *
 * STEP 1 — Validate (via Zod schema)
 *   ├─ fullName required, non-empty
 *   ├─ At least one phone number required
 *   ├─ phone.number: validate format (10 digits for India)
 *   └─ email: validate format if provided
 *
 * STEP 2 — Check for duplicates
 *   Search by primary phone number
 *   If exact match found → return 409 "Customer already exists"
 *
 * STEP 3 — Create customer
 *   Set default values and audit fields
 *
 * STEP 4 — Return created customer
 */
export const createCustomer = async (req: Request, res: Response) => {
  const { body } = await validateAsync(createCustomerSchema, req);
  const { fullName, phones, email, address, source } = body;

  // STEP 2 — Check for duplicates by primary phone or all phone numbers
  const primaryPhone = phones.find((p) => p.primary)?.number || phones[0]?.number;

  const existingCustomer = await CustomerModel.findOne({
    "phones.number": primaryPhone,
  });

  if (existingCustomer) {
    throw Errors.conflict(`Customer with phone number ${primaryPhone} already exists`);
  }

  // STEP 3 — Create customer with audit fields
  const customerId = req.user?.userId; // Current user from auth middleware (if available)

  // TODO make it so that we know customer is created by staff or by himself
  const newCustomer = new CustomerModel({
    fullName,
    phones,
    email: email?.trim(),
    address,
    source,
    createdBy: customerId,
    updatedBy: customerId,
  });

  await newCustomer.save();

  // STEP 4 — Return created customer
  ResponseFormatter.success(res, "Customer created successfully", newCustomer.toObject(), 201);
};
