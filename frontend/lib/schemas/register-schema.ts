import { z } from "zod";
import { requiredEmailSchema, strongPasswordSchema } from "@/lib/schemas/validation";

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters."),
    email: requiredEmailSchema(),
    password: strongPasswordSchema(),
    password_confirmation: z.string().min(1, "Confirm password is required."),
  })
  .refine((data) => data.password === data.password_confirmation, {
    path: ["password_confirmation"],
    message: "Passwords do not match.",
  });
