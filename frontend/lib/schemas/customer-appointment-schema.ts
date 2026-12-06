import { z } from "zod";
import { allowsMorning, minimumBookingDate } from "@/features/booking/booking-utils";
import {
  personNameSchema,
  philippineMobileSchema,
  requiredDateSchema,
  requiredEmailSchema,
} from "@/lib/schemas/validation";

export const customerAppointmentSchema = z
  .object({
    first_name: personNameSchema("First name"),
    last_name: personNameSchema("Last name"),
    phone_number: philippineMobileSchema(),
    email: requiredEmailSchema(),
    address: z.string().trim().min(5, "Service address is required."),
    address_pinned: z.string().optional(),
    address_lat: z.string().optional(),
    address_lng: z.string().optional(),
    preferred_date: requiredDateSchema("Preferred date").refine(
      (value) => value >= minimumBookingDate(),
      "Date cannot be in the past.",
    ),
    preferred_time: z.enum(["morning", "afternoon"], {
      message: "Preferred time is required.",
    }),
    appointment_date: requiredDateSchema("Appointment date"),
    appointment_time_from: z.string().regex(/^\d{2}:\d{2}$/, "Please select a preferred time."),
    appointment_time_until: z.string().optional(),
    travel_duration_minutes: z.number().int().min(20).max(480),
    service_type: z.string().min(1, "Service type is required."),
    service_type_other: z.string().trim().optional(),
    additional_notes: z.string().max(2000, "Notes must be 2000 characters or fewer.").optional(),
    consent: z.literal(true, {
      message: "You must agree to be contacted.",
    }),
  })
  .superRefine((value, context) => {
    if (value.preferred_time === "morning" && !allowsMorning(value.preferred_date)) {
      context.addIssue({
        code: "custom",
        path: ["preferred_time"],
        message: "Morning is no longer available for this date.",
      });
    }

    if (value.service_type === "other" && !value.service_type_other?.trim()) {
      context.addIssue({
        code: "custom",
        path: ["service_type_other"],
        message: "Please describe the service needed.",
      });
    }
  });
