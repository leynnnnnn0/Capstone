import { z } from "zod";
import { positiveNumberStringSchema, requiredDateSchema } from "@/lib/schemas/validation";

export const manualPaymentSchema = z.object({
  type: z.enum(["down_payment", "final_payment", "full_payment", "additional_charge"]),
  method: z.enum(["cash", "bank_transfer", "other"]),
  amount: positiveNumberStringSchema("Amount"),
  paid_at: requiredDateSchema("Paid date"),
  remarks: z.string().trim().max(1000, "Remarks must be 1000 characters or fewer.").optional(),
});
