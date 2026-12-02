import { z } from "zod";
import { addScheduleIssues, requiredDateSchema, requiredTimeSchema } from "@/lib/schemas/validation";

export const backJobFormSchema = z
  .object({
    scheduled_date: requiredDateSchema("Scheduled date"),
    scheduled_time_from: requiredTimeSchema("Start time"),
    scheduled_time_until: requiredTimeSchema("End time"),
    worker_ids: z.array(z.number()).min(1, "Please assign at least one staff member."),
    back_job_reason: z.enum([
      "unfinished_work",
      "warranty_claim",
      "quality_issue",
      "missing_parts",
      "customer_request",
      "other",
    ]),
    back_job_reason_other: z.string().trim().max(100, "Other reason must be 100 characters or fewer.").optional(),
    back_job_details: z
      .string()
      .trim()
      .min(5, "Details must be at least 5 characters.")
      .max(2000, "Details must be 2000 characters or fewer."),
    notes: z.string().trim().max(2000, "Internal notes must be 2000 characters or fewer.").optional(),
  })
  .superRefine((data, context) => {
    addScheduleIssues(context, {
      startDate: data.scheduled_date,
      startDateField: "scheduled_date",
      startTime: data.scheduled_time_from,
      startTimeField: "scheduled_time_from",
      endTime: data.scheduled_time_until,
      endTimeField: "scheduled_time_until",
      allowPastStartDate: true,
    });

    if (data.back_job_reason === "other" && !data.back_job_reason_other?.trim()) {
      context.addIssue({
        code: "custom",
        path: ["back_job_reason_other"],
        message: "Please enter the other reason.",
      });
    }
  });
