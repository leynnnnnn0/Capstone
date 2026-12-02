import { z } from "zod";
import { requiredEmailSchema, strongPasswordSchema } from "@/lib/schemas/validation";

export const resetPasswordSchema = z
  .object({
    email: requiredEmailSchema(),
    password: strongPasswordSchema("New password"),
    password_confirmation: z.string().min(1, "Confirm new password is required."),
  })
  .refine((data) => data.password === data.password_confirmation, {
    path: ["password_confirmation"],
    message: "Passwords do not match.",
  });
