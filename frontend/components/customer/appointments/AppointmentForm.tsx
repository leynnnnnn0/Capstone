"use client";

import { customerPanelClass } from "@/components/customer/shared/customer-surfaces";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { customerAppointmentSchema } from "@/lib/schemas/customer-appointment-schema";

import PrivacyAcknowledgement from "@/components/privacy/PrivacyAcknowledgement";
import { Checkbox } from "@/components/ui/checkbox";
import BookingScheduleFields from "@/components/booking/BookingScheduleFields";
import FormSelect from "@/components/form/FormSelect";
import NameInput from "@/components/form/NameInput";
import PhoneNumberInput from "@/components/form/PhoneNumberInput";
import LocationPicker from "@/components/landing/LocationPicker";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import {
  createCustomerAppointment,
  updateCustomerAppointment,
} from "@/features/customer/customer-api";
import {
  appointmentToCreatePrefillForm,
  appointmentToForm,
  createCustomerAppointmentForm,
  serviceOptions,
} from "@/features/customer/customer-utils";
import { zodIssuesToFieldErrors } from "@/lib/schemas/validation";
import type {
  CustomerAppointment,
  CustomerAppointmentForm,
} from "@/features/customer/types";

type FieldErrors = Partial<Record<keyof CustomerAppointmentForm | "form", string>>;

function fieldError(error: unknown, fallback: string): FieldErrors {
  if (!(error instanceof ApiError)) return { form: fallback };

  if (!error.errors) return { form: error.message };

  return Object.entries(error.errors).reduce<FieldErrors>((acc, [field, value]) => {
    acc[field as keyof FieldErrors] = Array.isArray(value) ? value[0] : value;
    return acc;
  }, {});
}

export default function AppointmentForm({
  appointment,
  prefillAppointment,
  isRebook = false,
}: {
  appointment?: CustomerAppointment;
  prefillAppointment?: CustomerAppointment;
  isRebook?: boolean;
}) {
  const router = useRouter();
  const [data, setData] = useState<CustomerAppointmentForm>(() =>
    appointment
      ? appointmentToForm(appointment)
      : prefillAppointment
        ? appointmentToCreatePrefillForm(prefillAppointment)
      : createCustomerAppointmentForm(),
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [validatedData, setValidatedData] = useState<CustomerAppointmentForm | null>(null);

  const setField = <K extends keyof CustomerAppointmentForm>(
    field: K,
    value: CustomerAppointmentForm[K],
  ) => {
    setData((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined, form: undefined }));
  };

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    if (!privacyAcknowledged) {
      setErrors({ form: "Please read and acknowledge the privacy notice." });
      return;
    }

    const parsed = customerAppointmentSchema.safeParse(data);
    if (!parsed.success) {
      setErrors(zodIssuesToFieldErrors<keyof CustomerAppointmentForm | "form">(parsed.error.issues));
      return;
    }

    setValidatedData(parsed.data as CustomerAppointmentForm);
    setConfirmOpen(true);
  }

  async function performSubmit() {
    setSaving(true);
    setErrors({});

    try {
      const payload = validatedData ?? data;
      const response = appointment
        ? await updateCustomerAppointment(appointment.id, payload)
        : await createCustomerAppointment(payload);

      toast.success(appointment ? "Appointment updated." : "Appointment created.");
      router.push(`/account/appointments/${response.data.id}`);
    } catch (error) {
      toast.error("Unable to save appointment.");
      setErrors(fieldError(error, "Unable to save appointment. Please try again."));
      setConfirmOpen(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <div className={customerPanelClass}>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField kind="name" label="First Name" value={data.first_name} error={errors.first_name} onChange={(value) => setField("first_name", value)} />
          <TextField kind="name" label="Last Name" value={data.last_name} error={errors.last_name} onChange={(value) => setField("last_name", value)} />
          <TextField kind="phone" label="Phone Number" value={data.phone_number} error={errors.phone_number} onChange={(value) => setField("phone_number", value)} />
          <TextField label="Email" value={data.email} error={errors.email} onChange={(value) => setField("email", value)} />
        </div>

        <div className="mt-4">
          <Label className="mb-1.5 block">Service Address</Label>
          <LocationPicker
            error={errors.address}
            initialValue={{
              address: data.address,
              pinned: data.address_pinned,
              lat: data.address_lat ? Number(data.address_lat) : null,
              lng: data.address_lng ? Number(data.address_lng) : null,
            }}
            onLocationChange={({ address, pinned, lat, lng }) => {
              setData((current) => ({
                ...current,
                address,
                address_pinned: pinned,
                address_lat: lat ? lat.toFixed(6) : "",
                address_lng: lng ? lng.toFixed(6) : "",
              }));
              setErrors((current) => ({ ...current, address: undefined, form: undefined }));
            }}
          />
          {errors.address && <p className="mt-1 text-xs text-red-500">{errors.address}</p>}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <FormSelect
            id="service_type"
            label="Service Type"
            value={data.service_type}
            options={[...serviceOptions]}
            error={errors.service_type}
            onValueChange={(value) => setField("service_type", value)}
          />
          {data.service_type === "other" && (
            <TextField
              label="Describe Service"
              value={data.service_type_other}
              error={errors.service_type_other}
              onChange={(value) => setField("service_type_other", value)}
            />
          )}
        </div>

        <div className="mt-4">
          <BookingScheduleFields
            currentSlot={appointment ? { date: appointment.preferred_date, time: appointment.preferred_time } : undefined}
            addressLat={data.address_lat}
            addressLng={data.address_lng}
            preferredDate={data.preferred_date}
            preferredTime={data.preferred_time}
            dateError={errors.preferred_date}
            timeError={errors.appointment_time_from || errors.preferred_time}
            onPreferredDateChange={(preferredDate, preferredTime) => {
              setData((current) => ({ ...current, preferred_date: preferredDate, preferred_time: preferredTime }));
              setErrors((current) => ({ ...current, preferred_date: undefined, preferred_time: undefined, form: undefined }));
            }}
            onPreferredTimeChange={(value) => setField("preferred_time", value)}
            onExactScheduleChange={(date, start, durationMinutes) => {
              setErrors((current) => ({ ...current, appointment_time_from: undefined, preferred_time: undefined }));
              setData((current) => ({
                ...current,
                appointment_date: date,
                appointment_time_from: start,
                appointment_time_until: "",
                travel_duration_minutes: durationMinutes,
              }));
            }}
          />
        </div>

        <div className="mt-4 space-y-1.5">
          <Label htmlFor="additional_notes">Additional Notes</Label>
          <Textarea
            id="additional_notes"
            rows={4}
            value={data.additional_notes}
            onChange={(event) => setField("additional_notes", event.target.value)}
            className="resize-none"
            placeholder="Access instructions, preferred details, measurements, or special requests."
          />
          {errors.additional_notes && <p className="text-xs text-red-500">{errors.additional_notes}</p>}
        </div>

      </div>

      <aside className="h-fit rounded-xl border bg-card p-5 shadow-sm sm:p-6 lg:sticky lg:top-28">
        <p className="text-lg font-semibold tracking-tight">
          {appointment ? "Update Appointment" : isRebook ? "Rebook Appointment" : "Create Appointment"}
        </p>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          You can edit this appointment while it is still pending. Once confirmed,
          our team will manage schedule changes with you directly.
        </p>
        <div className="mt-4 space-y-3">
          {!appointment && <div className="flex items-start gap-2">
            <Checkbox id="customer-consent" checked={data.consent} onCheckedChange={(checked) => setField("consent", checked === true)} />
            <label htmlFor="customer-consent" className="text-xs leading-relaxed text-muted-foreground">I agree to be contacted by call, SMS, or email about my appointment.</label>
          </div>}
          <PrivacyAcknowledgement checked={privacyAcknowledged} onChange={setPrivacyAcknowledged} />
          {errors.consent && <p className="text-xs text-destructive">{errors.consent}</p>}
        </div>
        {errors.form && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">{errors.form}</p>}
        <Button type="submit" className="mt-5 h-10 w-full" disabled={saving}>
          {saving
            ? "Saving..."
            : appointment
              ? "Save Changes"
              : prefillAppointment
                ? isRebook
                  ? "Create Rebooked Appointment"
                  : "Create Appointment"
                : "Create Appointment"}
        </Button>
      </aside>
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>{appointment ? "Save appointment changes?" : "Create appointment?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {appointment
                ? "This will update your pending appointment request."
                : "This will send your appointment request to the SOG team for review."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction disabled={saving} onClick={performSubmit}>
              {saving ? "Saving..." : appointment ? "Save Changes" : "Create Appointment"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}

function TextField({
  label,
  value,
  error,
  onChange,
  kind,
}: {
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  kind?: "name" | "phone";
}) {
  const id = label.toLowerCase().replaceAll(" ", "_");

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {kind === "name" ? (
        <NameInput id={id} value={value} onValueChange={onChange} />
      ) : kind === "phone" ? (
        <PhoneNumberInput id={id} value={value} onValueChange={onChange} />
      ) : (
        <Input id={id} value={value} onChange={(event) => onChange(event.target.value)} />
      )}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
