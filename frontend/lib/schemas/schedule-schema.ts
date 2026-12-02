import { z } from "zod";
import { addScheduleIssues, requiredDateSchema, requiredTimeSchema } from "@/lib/schemas/validation";

export const scheduleSchema = z
  .object({
    appointment_date: requiredDateSchema("Appointment date"),
    appointment_time_from: requiredTimeSchema("Start time"),
    appointment_time_until: requiredTimeSchema("End time"),
    worker_ids: z.array(z.number()).min(1, "Please assign at least one staff member."),
    remarks: z.string().trim().max(1000, "Remarks must be 1000 characters or fewer.").optional(),
  })
  .superRefine((data, context) => {
    addScheduleIssues(context, {
      startDate: data.appointment_date,
      startDateField: "appointment_date",
      startTime: data.appointment_time_from,
      startTimeField: "appointment_time_from",
      endTime: data.appointment_time_until,
      endTimeField: "appointment_time_until",
      requireFutureStart: true,
    });
  });
