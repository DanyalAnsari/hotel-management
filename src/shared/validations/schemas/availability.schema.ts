import { z } from "zod";
import { Types } from "mongoose";

export const calendarAvailabilitySchema = z.object({
  query: z.object({
    hallId: z.string().refine((val) => Types.ObjectId.isValid(val), "Invalid Hall ID"),
    month: z.string().transform(Number).pipe(z.number().min(1).max(12)),
    year: z.string().transform(Number).pipe(z.number().min(2024)),
  }),
});

export type CalendarAvailabilityRequest = z.infer<typeof calendarAvailabilitySchema>;

export const checkAvailabilitySchema = z.object({
  query: z.object({
    hallId: z
      .string({ message: "hallId is required" })
      .refine((val) => Types.ObjectId.isValid(val), "Invalid Hall ID"),
    eventDate: z.iso
      .datetime({ message: "eventDate must be a valid ISO date" })
      .transform((val) => {
        // Normalize to midnight UTC
        const d = new Date(val);
        d.setUTCHours(0, 0, 0, 0);
        return d;
      })
      .refine((d) => {
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);
        return d >= today;
      }, "eventDate must be today or in the future"),
    slotCode: z.string({ message: "slotCode is required" }).min(1, "slotCode cannot be empty"),
  }),
});

export type CheckAvailabilityRequest = z.infer<typeof checkAvailabilitySchema>;

export const allHallsAvailabilitySchema = z.object({
  query: z.object({
    date: z.iso.datetime({ message: "date must be a valid ISO date" }).transform((val) => {
      const d = new Date(val);
      d.setUTCHours(0, 0, 0, 0);
      return d;
    }),
  }),
});

export type AllHallsAvailabilityRequest = z.infer<typeof allHallsAvailabilitySchema>;
