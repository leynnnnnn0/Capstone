import { customerStatusMeta } from "@/features/customer/customer-utils";
import { formatTime } from "@/lib/format-time";
import { minimumBookingDate } from "@/features/booking/booking-utils";
import { CustomerStatus, customerStatusOptions } from "@/features/customer/status";
import type { AdminAppointment, AdminAppointmentForm } from "./types";

export const adminStatusMeta = customerStatusMeta;

export const adminServiceOptions = [
  { value: "all", label: "All Services" },
  { value: "quotation", label: "Quotation" },
  { value: "installation", label: "Installation" },
  { value: "repair", label: "Repair" },
  { value: "maintenance", label: "Maintenance" },
  { value: "inspection", label: "Inspection" },
  { value: "other", label: "Other" },
];

export const adminStatusOptions = [
  { value: "all", label: "All Statuses" },
  { value: "active", label: "Active" },
  { value: "today", label: "Scheduled today" },
  { value: "upcoming", label: "Upcoming" },
  { value: "ongoing", label: "Confirmed through in progress" },
  { value: "open", label: "Open" },
  { value: "missed", label: "No show / cancelled" },
  ...customerStatusOptions,
];

export function createAdminAppointmentForm(): AdminAppointmentForm {
  return {
    first_name: "",
    last_name: "",
    phone_number: "",
    email: "",
    address: "",
    address_pinned: "",
    address_lat: "",
    address_lng: "",
    preferred_date: minimumBookingDate(),
    preferred_time: "afternoon",
    service_type: "inspection",
    service_type_other: "",
    additional_notes: "",
    consent: true,
    status: CustomerStatus.Pending,
    appointment_date: minimumBookingDate(),
    appointment_time_from: "09:00",
    appointment_time_until: "11:00",
    worker_ids: [],
    quotation_notes: "",
    quotation_expires_at: "",
  };
}

export function formatAdminDate(value?: string | null) {
  if (!value) return "-";

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatAdminTime(value?: string | null) {
  return formatTime(value);
}

export function appointmentSchedule(appointment: AdminAppointment) {
  if (!appointment.appointment_date) return "Unscheduled";
  const from = formatAdminTime(appointment.appointment_time_from);
  const until = formatAdminTime(appointment.appointment_time_until);

  return `${formatAdminDate(appointment.appointment_date)}${from && until ? ` · ${from} - ${until}` : ""}`;
}

export function appointmentCalendarUrl(appointment: AdminAppointment) {
  if (!appointment.appointment_date || !appointment.appointment_time_from || !appointment.appointment_time_until) return "";

  const start = toCalendarDate(appointment.appointment_date, appointment.appointment_time_from);
  const end = toCalendarDate(appointment.appointment_date, appointment.appointment_time_until);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `SOG Appointment - ${appointment.full_name}`,
    dates: `${start}/${end}`,
    details: appointment.additional_notes ?? "",
    location: appointment.address,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function toCalendarDate(date: string, time: string) {
  const [hour = "00", minute = "00"] = time.split(":");
  return `${date.replaceAll("-", "")}T${hour.padStart(2, "0")}${minute.padStart(2, "0")}00`;
}
