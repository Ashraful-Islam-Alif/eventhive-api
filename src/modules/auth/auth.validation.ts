import { z } from "zod";

const requiredString = (name: string) =>
  z
    .string({ required_error: `${name} is required`, invalid_type_error: `${name} must be a string` })
    .trim()
    .min(1, `${name} is required`);

export const signupSchema = z.object({
  name: requiredString("name").max(255, "name is too long"),
  email: requiredString("email").email("Invalid email address").max(255).toLowerCase(),
  password: z
    .string({ required_error: "password is required", invalid_type_error: "password must be a string" })
    .min(6, "password must be at least 6 characters")
    .max(72, "password must be at most 72 characters"),
  role: z
    .enum(["attendee", "organizer"], {
      errorMap: () => ({ message: "role must be either attendee or organizer" }),
    })
    .optional(),
});

export const loginSchema = z.object({
  email: requiredString("email").email("Invalid email address").toLowerCase(),
  password: z
    .string({ required_error: "password is required", invalid_type_error: "password must be a string" })
    .min(1, "password is required"),
});
