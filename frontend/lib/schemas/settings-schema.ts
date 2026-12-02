import { z } from "zod";
import {
  optionalPhilippineMobileSchema,
  personNameSchema,
  requiredEmailSchema,
  strongPasswordSchema,
} from "@/lib/schemas/validation";

export const profileSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters.")
    .max(50, "Username must be 50 characters or fewer.")
    .regex(/^[a-zA-Z0-9._-]+$/, "Username can only contain letters, numbers, dots, underscores, and hyphens."),
  first_name: personNameSchema("First name"),
  last_name: personNameSchema("Last name"),
  email: requiredEmailSchema(),
  phone_number: optionalPhilippineMobileSchema(),
});

export const passwordSchema = z
  .object({
    current_password: z.string().min(1, "Current password is required."),
    password: strongPasswordSchema("New password"),
    password_confirmation: z.string().min(1, "Confirm new password is required."),
  })
  .refine((data) => data.password === data.password_confirmation, {
    path: ["password_confirmation"],
    message: "Passwords do not match.",
  });

export const passwordConfirmationSchema = z.object({
  password: z.string().min(1, "Password is required."),
});
