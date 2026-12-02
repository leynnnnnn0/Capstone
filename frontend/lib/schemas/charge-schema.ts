import { z } from "zod";
import { positiveNumberStringSchema } from "@/lib/schemas/validation";

export const chargeSchema = z.object({
  title: z.string().trim().min(2, "Charge title is required.").max(120, "Charge title is too long."),
  description: z.string().trim().max(1000, "Description is too long.").optional(),
  type: z.enum(["service_fee", "extra_material", "extra_labor", "delivery", "adjustment", "discount", "other"]),
  amount: positiveNumberStringSchema("Amount", { max: 9999999 }),
});
