import { z } from "zod";

// Phone number validation schema
const phoneSchema = z.object({
  type: z.enum(["mobile", "landline", "office", "whatsapp"]).describe("Type of phone number"),
  countryCode: z.string().min(1, "Country code required").describe("+91 for India"),
  number: z
    .string()
    .refine((val) => /^\d{10}$/.test(val), "Phone number must be exactly 10 digits"),
  primary: z.boolean().optional().describe("Mark as primary contact number"),
});

// Address schema
const addressSchema = z
  .object({
    line1: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    pincode: z.string().optional(),
  })
  .optional();

// Create customer schema
export const createCustomerSchema = z.object({
  body: z.object({
    fullName: z.string({ message: "fullName is required" }).min(1, "fullName cannot be empty"),
    phones: z.array(phoneSchema).min(1, "At least one phone number is required"),
    email: z.email("Invalid email format").optional(),
    address: addressSchema,
    source: z
      .enum(["WALK_IN", "PHONE", "WHATSAPP", "WEBSITE", "OTHER"])
      .optional()
      .describe("Customer acquisition source"),
  }),
});

export type CreateCustomerRequest = z.infer<typeof createCustomerSchema>;
