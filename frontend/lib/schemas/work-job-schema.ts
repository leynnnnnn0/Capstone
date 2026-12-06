import { z } from "zod";
import {
  addScheduleIssues,
  optionalEmailSchema,
  personNameSchema,
  philippineMobileSchema,
  requiredDateSchema,
  requiredTimeSchema,
} from "@/lib/schemas/validation";

export const workJobSchema = z.object({
  first_name: personNameSchema("First name"),
  last_name: personNameSchema("Last name"),
  phone_number: philippineMobileSchema(),
  email: optionalEmailSchema(),
  address: z.string().trim().min(5, "Address is required."),
  service_type: z.string().min(1, "Service type is required."),
  service_type_other: z.string().trim().optional(),
  scheduled_date: requiredDateSchema("Work job date"),
  scheduled_time_from: requiredTimeSchema("Start time"),
  scheduled_time_until: requiredTimeSchema("End time"),
  worker_ids: z.array(z.number()).min(1, "Assign at least one staff member."),
  is_down_payment_required: z.boolean(),
  down_payment_percentage: z.coerce
    .number()
    .min(1, "Down payment must be at least 1%.")
    .max(100, "Down payment cannot exceed 100%."),
  fabrication_status: z.enum([
    "not_required",
    "pending",
    "materials_preparation",
    "waiting_for_materials",
    "queued",
    "in_progress",
    "quality_check",
    "on_hold",
    "ready_for_installation",
  ]),
  fabrication_expected_completion_date: z.string().optional(),
  fabrication_notes: z.string().max(2000, "Fabrication notes must be 2000 characters or fewer.").optional(),
  notes: z.string().max(2000, "Notes must be 2000 characters or fewer.").optional(),
}).superRefine((value, context) => {
  if (value.service_type === "other" && !value.service_type_other?.trim()) {
    context.addIssue({
      code: "custom",
      path: ["service_type_other"],
      message: "Describe the service type.",
    });
  }

  if (
    value.fabrication_status !== "not_required" &&
    value.fabrication_status !== "ready_for_installation" &&
    !value.fabrication_expected_completion_date
  ) {
    context.addIssue({
      code: "custom",
      path: ["fabrication_expected_completion_date"],
      message: "Set an expected fabrication completion date for the customer.",
    });
  }

  if (value.fabrication_status !== "not_required" && value.fabrication_expected_completion_date && value.scheduled_date < value.fabrication_expected_completion_date) {
    context.addIssue({
      code: "custom",
      path: ["scheduled_date"],
      message: "Work job date must be on or after the expected fabrication completion date.",
    });
  }

  addScheduleIssues(context, {
    startDate: value.scheduled_date,
    startDateField: "scheduled_date",
    startTime: value.scheduled_time_from,
    startTimeField: "scheduled_time_from",
    endTime: value.scheduled_time_until,
    endTimeField: "scheduled_time_until",
    allowPastStartDate: false,
    requireFutureStart: true,
  });
});
