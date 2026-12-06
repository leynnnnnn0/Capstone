"use client";

import { useEffect, useState } from "react";
import { CalendarClock } from "lucide-react";
import { toast } from "sonner";
import WorkerMultiSelect from "@/components/admin-appointments/WorkerMultiSelect";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { fetchAvailableWorkers } from "@/features/admin-appointments/admin-appointment-api";
import type { AdminWorker } from "@/features/admin-appointments/types";
import { rescheduleWorkJob } from "@/features/admin-work-jobs/admin-work-job-api";
import type { AdminWorkJob } from "@/features/admin-work-jobs/types";
import { ApiError } from "@/lib/api";
import { scheduleSchema } from "@/lib/schemas/schedule-schema";
import { normalizeTimeInput, todayIsoDate } from "@/lib/schemas/validation";

export default function AdminWorkJobReschedule({ workJob, onUpdated }: { workJob: AdminWorkJob; onUpdated: (job: AdminWorkJob) => void }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(() => initialSchedule(workJob));
  const [availability, setAvailability] = useState<{ key: string; workers: AdminWorker[]; error?: string } | null>(null);
  const key = `${form.appointment_date}|${form.appointment_time_from}|${form.appointment_time_until}|${workJob.id}`;
  const current = availability?.key === key ? availability : null;
  const workers = current?.workers ?? [];
  const today = todayIsoDate();
  const completion = workJob.fabrication.status !== "not_required" ? workJob.fabrication.expected_completion_date ?? "" : "";
  const minimumDate = completion > today ? completion : today;

  useEffect(() => {
    if (!open || !form.appointment_date || !form.appointment_time_from || !form.appointment_time_until) return;
    let active = true;
    fetchAvailableWorkers({ appointment_date: form.appointment_date, appointment_time_from: form.appointment_time_from, appointment_time_until: form.appointment_time_until, worker_ids: [], work_job_id: workJob.id })
      .then((response) => { if (active) setAvailability({ key, workers: response.data }); })
      .catch((caught) => { if (active) setAvailability({ key, workers: [], error: caught instanceof ApiError ? caught.message : "Unable to check staff availability." }); });
    return () => { active = false; };
  }, [open, key, form.appointment_date, form.appointment_time_from, form.appointment_time_until, workJob.id]);

  async function save() {
    const parsed = scheduleSchema.safeParse(form);
    if (!parsed.success) { setError(parsed.error.issues[0].message); return; }
    if (form.appointment_date < minimumDate) { setError("Work job date must be on or after fabrication completion."); return; }
    if (!form.remarks.trim()) { setError("Please provide a reason for rescheduling."); return; }
    if (!current || current.error || form.worker_ids.some((id) => !workers.some((worker) => worker.id === id))) {
      setError("Please select available staff for the new schedule."); return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await rescheduleWorkJob(workJob.id, {
        scheduled_date: parsed.data.appointment_date,
        scheduled_time_from: parsed.data.appointment_time_from,
        scheduled_time_until: parsed.data.appointment_time_until,
        worker_ids: parsed.data.worker_ids,
        reason: form.remarks.trim(),
      });
      onUpdated(response.data);
      setOpen(false);
      toast.success("Work job rescheduled.");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Unable to reschedule this work job.");
    } finally { setSaving(false); }
  }

  return <>
    <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => {
      setForm(initialSchedule(workJob)); setAvailability(null); setError(""); setOpen(true);
    }}><CalendarClock className="size-3.5" />Reschedule</Button>
    <Dialog open={open} onOpenChange={(value) => { if (!saving) setOpen(value); }}>
      <DialogContent showCloseButton={!saving}>
        <DialogHeader><DialogTitle>Reschedule work job</DialogTitle><DialogDescription>Choose the new visit date, time, and available staff.</DialogDescription></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="reschedule_job_date">Scheduled Date</Label><DateField id="reschedule_job_date" min={minimumDate} value={form.appointment_date} onChange={(value) => { setError(""); setForm((old) => ({ ...old, appointment_date: value, worker_ids: [] })); }} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="reschedule_job_from">From</Label><Input id="reschedule_job_from" type="time" value={form.appointment_time_from} onChange={(event) => setForm((old) => ({ ...old, appointment_time_from: event.target.value, worker_ids: [] }))} /></div>
            <div className="space-y-1.5"><Label htmlFor="reschedule_job_until">Until</Label><Input id="reschedule_job_until" type="time" min={form.appointment_time_from} value={form.appointment_time_until} onChange={(event) => setForm((old) => ({ ...old, appointment_time_until: event.target.value, worker_ids: [] }))} /></div>
          </div>
          <WorkerMultiSelect workers={workers} value={form.worker_ids} onChange={(ids) => setForm((old) => ({ ...old, worker_ids: ids }))} placeholder={!current ? "Checking available staff…" : current.error ? "Unable to load available staff" : undefined} />
          <div className="space-y-1.5"><Label htmlFor="reschedule_job_reason">Reason</Label><Textarea id="reschedule_job_reason" value={form.remarks} onChange={(event) => setForm((old) => ({ ...old, remarks: event.target.value }))} /></div>
          {(error || current?.error) && <p role="alert" className="text-sm text-destructive">{error || current?.error}</p>}
        </div>
        <DialogFooter><Button variant="outline" disabled={saving} onClick={() => setOpen(false)}>Cancel</Button><Button disabled={saving || !current || Boolean(current.error) || !form.worker_ids.length} onClick={save}>{saving ? "Saving…" : "Save new schedule"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}

function initialSchedule(job: AdminWorkJob) {
  return {
    appointment_date: job.scheduled_date ?? "",
    appointment_time_from: normalizeTimeInput(job.scheduled_time_from ?? ""),
    appointment_time_until: normalizeTimeInput(job.scheduled_time_until ?? ""),
    worker_ids: job.workers.map((worker) => worker.id),
    remarks: "",
  };
}
