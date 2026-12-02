import { z } from "zod";

const text = (name: string, max: number) =>
  z
    .string({ required_error: `${name} is required`, invalid_type_error: `${name} must be a string` })
    .trim()
    .min(1, `${name} is required`)
    .max(max, `${name} is too long`);

const dateField = z
  .string({ required_error: "date is required", invalid_type_error: "date must be an ISO date string" })
  .refine((v) => !Number.isNaN(Date.parse(v)), "date must be a valid date");

const totalSeats = z
  .number({ required_error: "total_seats is required", invalid_type_error: "total_seats must be a number" })
  .int("total_seats must be an integer")
  .min(1, "total_seats must be greater than 0")
  .max(2147483647, "total_seats is too large");

const price = z
  .number({ required_error: "price is required", invalid_type_error: "price must be a number" })
  .finite("price must be a valid number")
  .min(0, "price must be 0 or greater")
  .max(99999999.99, "price is too large");

export const createEventSchema = z.object({
  title: text("title", 255),
  description: text("description", 10000),
  category: text("category", 100),
  date: dateField,
  location: text("location", 255),
  total_seats: totalSeats,
  price,
});

export const updateEventSchema = z
  .object({
    title: text("title", 255).optional(),
    description: text("description", 10000).optional(),
    category: text("category", 100).optional(),
    date: dateField.optional(),
    location: text("location", 255).optional(),
    total_seats: totalSeats.optional(),
    price: price.optional(),
  })
  .refine((obj) => Object.values(obj).some((v) => v !== undefined), {
    message: "At least one updatable field is required",
    path: ["body"],
  });

export const idParamSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d{0,9}$/, "id must be a positive integer")
    .refine((v) => Number(v) <= 2147483647, "id must be a positive integer"),
});

export const listQuerySchema = z.object({
  search: z.string({ invalid_type_error: "search must be a string" }).optional(),
});
