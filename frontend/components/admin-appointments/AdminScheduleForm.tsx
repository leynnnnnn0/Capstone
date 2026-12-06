"use client";

import { formatTime } from "@/lib/format-time";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, CheckCircle2, Clock, Loader2, Users } from "lucide-react";
import { toast } from "sonner";
import { scheduleSchema } from "@/lib/schemas/schedule-schema";

import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import WorkerMultiSelect from "@/components/admin-appointments/WorkerMultiSelect";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import FormSelect from "@/components/form/FormSelect";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  confirmAppointment,
  rescheduleAppointment,
} from "@/features/admin-appointments/admin-appointment-api";
import { formatAdminDate, formatAdminTime } from "@/features/admin-appointments/admin-appointment-utils";
import { CustomerStatus } from "@/features/customer/status";
import type { AdminAppointment, AdminWorker, SchedulePayload } from "@/features/admin-appointments/types";
import { todayIsoDate, timeToMinutes, zodIssuesToFieldErrors } from "@/lib/schemas/validation";
import { api, ApiError } from "@/lib/api";

type ScheduleErrors = Partial<Record<keyof SchedulePayload | "form", string>>;

export default function AdminScheduleForm({
  appointment,
  workers,
  onUpdated,
  readOnly = false,
}: {
  appointment: AdminAppointment;
  workers: AdminWorker[];
  onUpdated: (appointment: AdminAppointment) => void;
  readOnly?: boolean;
}) {
  const [data, setData] = useState<SchedulePayload>({
    appointment_date: appointment.appointment_date ?? appointment.preferred_date ?? "",
    appointment_time_from: appointment.appointment_time_from ?? "",
    appointment_time_until: appointment.appointment_time_until ?? "",
    worker_ids: appointment.workers.map((worker) => worker.id),
    remarks: "",
  });
  const [availability, setAvailability] = useState<{ key: string; slots: { start_time: string; end_time: string }[]; disabled_dates: string[] } | null>(null);
  const [calendarMonth, setCalendarMonth] = useState((appointment.appointment_date ?? appointment.preferred_date ?? todayIsoDate()).slice(0, 7));
  const [refresh, setRefresh] = useState(0);
  const [availabilityError, setAvailabilityError] = useState("");
  const [errors, setErrors] = useState<ScheduleErrors>({});
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const canReschedule = [
    CustomerStatus.Confirmed,
    CustomerStatus.Rescheduled,
    CustomerStatus.OnTheWay,
    CustomerStatus.InProgress,
  ].includes(appointment.status);
  const canSetSchedule = [
    CustomerStatus.Pending,
    CustomerStatus.Reopened,
  ].includes(appointment.status);
  const canSchedule = !readOnly && (canSetSchedule || canReschedule);
  const scheduleButtonLabel = canSetSchedule ? "Set Schedule" : "Reschedule";
  const today = todayIsoDate();
  const duration = Math.max(20, (timeToMinutes(appointment.appointment_time_until ?? "") ?? 600) - (timeToMinutes(appointment.appointment_time_from ?? "") ?? 540));
  const staffKey = [...data.worker_ids].sort((a, b) => a - b).join(",");
  const availabilityKey = `${data.appointment_date}|${calendarMonth}|${staffKey}|${duration}|${refresh}`;
  const slots = availability?.key === availabilityKey ? availability.slots : [];
  const loadingSlots = Boolean(data.worker_ids.length && data.appointment_date && availability?.key !== availabilityKey && !availabilityError);
  const selectedWorkerNames = useMemo(
    () => data.worker_ids.map((id) => workers.find((worker) => worker.id === id)?.full_name).filter(Boolean).join(", "),
    [data.worker_ids, workers],
  );

  function openScheduleDialog() {
    setData({
      appointment_date: appointment.appointment_date ?? appointment.preferred_date ?? "",
      appointment_time_from: appointment.appointment_time_from ?? "",
      appointment_time_until: appointment.appointment_time_until ?? "",
      worker_ids: appointment.workers.map((worker) => worker.id),
      remarks: "",
    });
    setCalendarMonth((appointment.appointment_date ?? appointment.preferred_date ?? today).slice(0, 7));
    setRefresh((current) => current + 1);
    setErrors({});
    setScheduleOpen(true);
  }

  useEffect(() => {
    if (!scheduleOpen || !data.appointment_date || !staffKey) return;
    let active = true;
    const query = new URLSearchParams({ date: data.appointment_date, month: calendarMonth, duration_minutes: String(duration) });
    staffKey.split(",").forEach((id) => query.append("worker_ids[]", id));
    api<{ slots: { start_time: string; end_time: string }[]; disabled_dates: string[] }>(`/api/v1/appointments/${appointment.id}/available-slots?${query}`, { cache: "no-store" })
      .then((result) => {
        if (!active) return;
        setAvailability({ ...result, key: availabilityKey });
      })
      .catch(() => { if (active) setAvailabilityError("Unable to load available times. Please reopen the schedule and try again."); });
    return () => { active = false; };
  }, [scheduleOpen, appointment.id, data.appointment_date, calendarMonth, duration, staffKey, availabilityKey]);

  function setField<K extends keyof SchedulePayload>(field: K, value: SchedulePayload[K]) {
    setData((current) => ({ ...current, [field]: value,
      ...(field === "appointment_date" || field === "worker_ids" ? { appointment_time_from: "", appointment_time_until: "" } : {}),
    }));
    setAvailabilityError("");
    if (field === "appointment_date" && value) setCalendarMonth(String(value).slice(0, 7));
    setErrors((current) => ({ ...current, [field]: undefined, form: undefined }));
  }

  function validate() {
    const parsed = scheduleSchema.safeParse(data);

    if (!parsed.success) {
      setErrors(zodIssuesToFieldErrors<keyof SchedulePayload | "form">(parsed.error.issues));
      return false;
    }

    if (!slots.some((slot) => slot.start_time === data.appointment_time_from && slot.end_time === data.appointment_time_until)) {
      setErrors({ appointment_time_from: "Please select an available time for the assigned staff." });
      return false;
    }
    setErrors({});
    return true;
  }

  async function saveSchedule() {
    const parsed = scheduleSchema.safeParse(data);

    if (!parsed.success) {
      setErrors(zodIssuesToFieldErrors<keyof SchedulePayload | "form">(parsed.error.issues));
      setConfirmOpen(false);
      return;
    }

    setSaving(true);
    setErrors({});

    const payload = parsed.data as SchedulePayload;

    try {
      const response =
        canSetSchedule
          ? await confirmAppointment(appointment.id, payload)
          : await rescheduleAppointment(appointment.id, payload);

      onUpdated(response.data);
      setScheduleOpen(false);
      setConfirmOpen(false);
      toast.success(canSetSchedule ? "Appointment accepted and scheduled." : "Appointment rescheduled.");
    } catch (error) {
      setErrors(toScheduleErrors(error));
      setConfirmOpen(false);
      setScheduleOpen(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="space-y-4 rounded-lg border bg-card p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-widest text-primary">
              Appointment Slot
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">Inspection schedule and assigned team.</p>
          </div>
          <div className="flex items-center gap-1">
            {canSchedule && (
              <Button type="button" variant="ghost" size="sm" onClick={openScheduleDialog}>
                {scheduleButtonLabel}
              </Button>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <DisplayRow icon={CalendarDays} label="Appointment Date" value={formatAdminDate(appointment.appointment_date)} />
          <div className="grid grid-cols-2 gap-3">
            <DisplayRow icon={Clock} label="From" value={formatAdminTime(appointment.appointment_time_from) || "-"} />
            <DisplayRow icon={Clock} label="Until" value={formatAdminTime(appointment.appointment_time_until) || "-"} />
          </div>
          <DisplayRow
            icon={Users}
            label="Assigned Staff"
            value={appointment.workers.length ? appointment.workers.map((worker) => worker.full_name).join(", ") : "No staff assigned yet"}
          />
        </div>

        {errors.form && <p className="rounded-md bg-red-50 p-3 text-sm text-red-600">{errors.form}</p>}
      </div>

      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{canSetSchedule ? "Set appointment schedule" : "Reschedule appointment"}</DialogTitle>
            <DialogDescription>Set the inspection date, time range, and assigned staff.</DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (validate()) setConfirmOpen(true);
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="appointment_date">Appointment Date</Label>
              <DateField
                id="appointment_date"
                min={today}
                disabledDates={availability?.key === availabilityKey ? availability.disabled_dates : []}
                datesLoading={loadingSlots}
                onMonthChange={(month) => setCalendarMonth(`${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`)}
                value={data.appointment_date}
                onChange={(value) => setField("appointment_date", value)}
              />
              {errors.appointment_date && <p className="text-xs text-red-500">{errors.appointment_date}</p>}
            </div>

            <WorkerMultiSelect
              workers={workers}
              value={data.worker_ids}
              onChange={(value) => setField("worker_ids", value)}
              label="Assign Staff"
              error={errors.worker_ids}
            />
            <FormSelect
              id="appointment_time_from"
              label="Available Time"
              value={slots.some((slot) => slot.start_time === data.appointment_time_from) ? data.appointment_time_from : ""}
              options={slots.map((slot) => ({ value: slot.start_time, label: `${formatTime(slot.start_time)} - ${formatTime(slot.end_time)}` }))}
              placeholder={loadingSlots ? "Loading available times…" : "Select an available time"}
              onOpenChange={(open) => { if (open) { setAvailabilityError(""); setRefresh((current) => current + 1); } }}
              onValueChange={(value) => {
                const slot = slots.find((item) => item.start_time === value);
                if (slot) setData((current) => ({ ...current, appointment_time_from: slot.start_time, appointment_time_until: slot.end_time }));
                setErrors((current) => ({ ...current, appointment_time_from: undefined, appointment_time_until: undefined }));
              }}
              error={errors.appointment_time_from ?? errors.appointment_time_until}
            />
            <p className="text-xs text-muted-foreground">
              {!data.worker_ids.length ? "Choose staff to see their available times."
                : loadingSlots ? "Checking the selected staff’s schedules…"
                : availabilityError || (!slots.length ? "No available times for these staff on this date. Choose another date or change the staff." : "")}
            </p>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setScheduleOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving || loadingSlots || !slots.some((slot) => slot.start_time === data.appointment_time_from && slot.end_time === data.appointment_time_until)}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                Review Slot
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{canSetSchedule ? "Confirm appointment slot" : "Reschedule appointment"}</DialogTitle>
            <DialogDescription>Review the slot details before saving.</DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border text-sm">
            <ModalRow label="Customer" value={appointment.full_name} />
            <ModalRow label="Date" value={data.appointment_date || "-"} />
            <ModalRow label="Time" value={`${formatTime(data.appointment_time_from) || "-"} - ${formatTime(data.appointment_time_until) || "-"}`} />
            <ModalRow label="Staff" value={selectedWorkerNames || "-"} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="schedule_remarks">{canSetSchedule ? "Remarks" : "Reason"}</Label>
            <Textarea id="schedule_remarks" value={data.remarks ?? ""} onChange={(event) => setField("remarks", event.target.value)} className="resize-none" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmOpen(false)}>Go Back</Button>
            <Button type="button" onClick={saveSchedule} disabled={saving}>{saving ? "Saving..." : "Save Slot"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function DisplayRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof CalendarDays;
  label: string;
  value: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
        <Icon className="size-3.5" />
        {label}
      </div>
      <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm font-medium">{value}</div>
    </div>
  );
}

function ModalRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b px-3 py-2 last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}

function toScheduleErrors(error: unknown): ScheduleErrors {
  if (!(error instanceof ApiError)) return { form: "Unable to save appointment slot." };
  if (!error.errors) return { form: error.message };

  return Object.entries(error.errors).reduce<ScheduleErrors>((acc, [field, value]) => {
    acc[field as keyof ScheduleErrors] = Array.isArray(value) ? value[0] : value;
    return acc;
  }, {});
}
