import { z } from "zod";

export const refundSchema = z.object({
  amount: z.coerce.number().positive("Refund amount must be greater than zero."),
  method: z.enum(["paypal", "cash", "bank_transfer", "other"], {
    message: "Select how this refund will be processed.",
  }),
  reason: z
    .string()
    .trim()
    .min(3, "Reason is required.")
    .max(500, "Reason must be 500 characters or fewer."),
});
