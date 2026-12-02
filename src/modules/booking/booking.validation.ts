import { z } from "zod";

export const createBookingSchema = z.object({
  event_id: z
    .number({ required_error: "event_id is required", invalid_type_error: "event_id must be a number" })
    .int("event_id must be an integer")
    .min(1, "event_id must be a positive integer")
    .max(2147483647, "event_id is too large"),
  tickets_booked: z
    .number({
      required_error: "tickets_booked is required",
      invalid_type_error: "tickets_booked must be a number",
    })
    .int("tickets_booked must be an integer")
    .min(1, "Must be at least 1")
    .max(2147483647, "tickets_booked is too large"),
});

export const bookingIdSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d{0,9}$/, "id must be a positive integer")
    .refine((v) => Number(v) <= 2147483647, "id must be a positive integer"),
});
