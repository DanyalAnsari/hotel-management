import { validateAsync } from "@/shared/validations";
import {
  allHallsAvailabilitySchema,
  calendarAvailabilitySchema,
  checkAvailabilitySchema,
} from "@/shared/validations/schemas/availability.schema";
import { ResponseFormatter } from "@/shared/utils/response.utils";
import { Request, Response } from "express";
import {
  checkSlotAvailability,
  buildMonthCalendar,
  buildAllHallsAvailabilityGrid,
} from "@/services/slot.service";

export const checkAvailabilityForDate = async (req: Request, res: Response) => {
  const {
    query: { hallId, eventDate, slotCode },
  } = await validateAsync(checkAvailabilitySchema, req);

  // Use unified availability check from slot.service
  const availability = await checkSlotAvailability(hallId, eventDate, slotCode);

  return ResponseFormatter.success(res, undefined, availability);
};

export const checkAvailabilityForMonth = async (req: Request, res: Response) => {
  const {
    query: { hallId, month, year },
  } = await validateAsync(calendarAvailabilitySchema, req);

  // Use unified calendar builder from slot.service
  const calendar = await buildMonthCalendar(hallId, month, year);

  return ResponseFormatter.success(res, "Calendar availability fetched", calendar);
};

export const checkAvailabilityForAllHalls = async (req: Request, res: Response) => {
  const {
    query: { date },
  } = await validateAsync(allHallsAvailabilitySchema, req);

  // Use unified grid builder from slot.service
  const hallsGrid = await buildAllHallsAvailabilityGrid(date);

  return ResponseFormatter.success(res, undefined, {
    date: date.toISOString().split("T")[0],
    halls: hallsGrid,
  });
};
