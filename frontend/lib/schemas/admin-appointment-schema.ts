import { z } from "zod";
import { customerStatusValues } from "@/features/customer/status";
import {
  addScheduleIssues,
  optionalEmailSchema,
  personNameSchema,
  philippineMobileSchema,
  requiredDateSchema,
  requiredTimeSchema,
} from "@/lib/schemas/validation";

export const adminAppointmentSchema = z.object({
  first_name: personNameSchema("First name"),
  last_name: personNameSchema("Last name"),
  phone_number: philippineMobileSchema(),
  email: optionalEmailSchema(),
  address: z.string().trim().min(5, "Service address is required."),
  address_pinned: z.string().optional(),
  address_lat: z.string().optional(),
  address_lng: z.string().optional(),
  preferred_date: z.string().optional(),
  preferred_time: z.enum(["morning", "afternoon"]),
  service_type: z.string().min(1, "Service type is required."),
  service_type_other: z.string().trim().optional(),
  additional_notes: z.string().max(2000, "Notes must be 2000 characters or fewer.").optional(),
  consent: z.boolean(),
  status: z.enum(customerStatusValues, { message: "Status is required." }),
  appointment_date: requiredDateSchema("Appointment date"),
  appointment_time_from: requiredTimeSchema("Start time"),
  appointment_time_until: requiredTimeSchema("End time"),
  worker_ids: z.array(z.number()),
  quotation_notes: z.string().max(2000, "Quotation notes must be 2000 characters or fewer.").optional(),
  quotation_expires_at: z.string().optional(),
}).superRefine((value, context) => {
  if (value.service_type === "other" && !value.service_type_other?.trim()) {
    context.addIssue({
      code: "custom",
      path: ["service_type_other"],
      message: "Describe the service type.",
    });
  }

  if (value.status === "confirmed" && value.worker_ids.length === 0) {
    context.addIssue({
      code: "custom",
      path: ["worker_ids"],
      message: "Assign at least one staff member when confirming an appointment.",
    });
  }

  addScheduleIssues(context, {
    startDate: value.appointment_date,
    startDateField: "appointment_date",
    startTime: value.appointment_time_from,
    startTimeField: "appointment_time_from",
    endTime: value.appointment_time_until,
    endTimeField: "appointment_time_until",
    requireFutureStart: true,
  });
});
