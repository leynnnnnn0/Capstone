"use client";

import { formatTime } from "@/lib/format-time";

import { customerRecordSurfaceClass } from "@/components/customer/shared/customer-surfaces";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BriefcaseBusiness, CalendarClock, FileText, LayoutList, RotateCcw, Pencil, XCircle } from "lucide-react";
import { Tabs } from "radix-ui";

import AppointmentInfoCard from "@/components/customer/appointments/AppointmentInfoCard";
import CustomerOrderNextStepCard from "@/components/customer/appointments/CustomerOrderNextStepCard";
import CustomerActivityLog from "@/components/customer/shared/CustomerActivityLog";
import CustomerContactLocationSheet from "@/components/customer/shared/CustomerContactLocationSheet";
import CustomerRecordProgress from "@/components/customer/shared/CustomerRecordProgress";
import CustomerRecordTabs, { customerRecordTabPanelClass } from "@/components/customer/shared/CustomerRecordTabs";
import CustomerQuoteSummary from "@/components/customer/shared/CustomerQuoteSummary";
import CustomerStatusBadge from "@/components/customer/shared/CustomerStatusBadge";
import { CustomerStatus, statusIn } from "@/features/customer/status";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DetailPageSkeleton } from "@/components/ui/page-skeletons";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  approveCustomerQuotation,
  cancelCustomerAppointment,
  getCustomerAppointment,
  rescheduleCustomerAppointment,
} from "@/features/customer/customer-api";
import type { CustomerAppointment } from "@/features/customer/types";
import { todayIsoDate, timeToMinutes } from "@/features/forms/validation";
import { affectsAppointment } from "@/features/notifications/record-changes";
import { useRealtimeRefresh } from "@/hooks/use-realtime";
import { ApiError } from "@/lib/api";
import { toast } from "sonner";

const appointmentTabs = [
  { value: "overview", label: "Overview", icon: LayoutList },
  { value: "quotation", label: "Quotation", icon: FileText },
];

const appointmentStages = [
  { status: CustomerStatus.Pending, label: "Requested" },
  { status: CustomerStatus.Confirmed, label: "Confirmed" },
  { status: CustomerStatus.OnTheWay, label: "On the way" },
  { status: CustomerStatus.InProgress, label: "In progress" },
  { status: CustomerStatus.Completed, label: "Completed" },
];

type RescheduleForm = {
  appointment_date: string;
  appointment_time_from: string;
  appointment_time_until: string;
  reason: string;
};

export default function AppointmentDetailPage({ appointmentId }: { appointmentId: string }) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("overview");
  const [appointment, setAppointment] = useState<CustomerAppointment | null>(null);
  const [approving, setApproving] = useState(false);
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleError, setRescheduleError] = useState("");
  const [rescheduleForm, setRescheduleForm] = useState<RescheduleForm>({
    appointment_date: "",
    appointment_time_from: "",
    appointment_time_until: "",
    reason: "",
  });

  const reload = useCallback(() => {
    getCustomerAppointment(appointmentId)
      .then((response) => setAppointment(response.data))
      .catch(() => { /* Keep the last successful snapshot. */ });
  }, [appointmentId]);

  useEffect(() => {
    reload();
  }, [reload]);

  useRealtimeRefresh((payload) => {
    if (affectsAppointment(payload, Number(appointmentId), appointment?.work_job)) reload();
  }, ["appointment", "quotation", "work_job"]);

  async function cancelAppointment() {
    if (!appointment || !reason.trim()) return;

    try {
      setCancelling(true);
      setCancelError("");
      const response = await cancelCustomerAppointment(appointment.id, reason);
      setAppointment({
        ...response.data,
        status: CustomerStatus.Cancelled,
        status_label: "Cancelled",
        can_edit: false,
        can_cancel: false,
      });
      setReason("");
      setCancelOpen(false);
      toast.success("Appointment Cancelled");
    } catch (error) {
      try {
        const latest = await getCustomerAppointment(appointment.id);

        if (latest.data.customer_change_cutoff_passed) {
          setAppointment(latest.data);
          setCancelOpen(false);
          return;
        }

        if (latest.data.status === CustomerStatus.Cancelled) {
          setAppointment({
            ...latest.data,
            can_edit: false,
            can_cancel: false,
          });
          setReason("");
          setCancelOpen(false);
          return;
        }
      } catch {
        // Keep the original cancellation error below.
      }

      setCancelError(error instanceof ApiError ? error.message : "We could not cancel this appointment. Please try again.");
    } finally {
      setCancelling(false);
    }
  }

  function seedRescheduleForm(nextAppointment = appointment) {
    if (!nextAppointment) return;

    setRescheduleForm({
      appointment_date: nextAppointment.appointment_date ?? nextAppointment.preferred_date,
      appointment_time_from: nextAppointment.appointment_time_from ?? "09:00",
      appointment_time_until: nextAppointment.appointment_time_until ?? "11:00",
      reason: "",
    });
    setRescheduleError("");
  }

  function updateRescheduleField<K extends keyof RescheduleForm>(field: K, value: RescheduleForm[K]) {
    setRescheduleForm((current) => ({ ...current, [field]: value }));
    setRescheduleError("");
  }

  function validateRescheduleForm() {
    const today = todayIsoDate();
    const startMinutes = timeToMinutes(rescheduleForm.appointment_time_from);
    const endMinutes = timeToMinutes(rescheduleForm.appointment_time_until);

    if (!rescheduleForm.appointment_date) return "Choose a new appointment date.";
    if (rescheduleForm.appointment_date < today) return "Appointment date cannot be before today.";
    if (startMinutes === null) return "Enter a valid start time.";
    if (endMinutes === null) return "Enter a valid end time.";
    if (endMinutes <= startMinutes) return "End time must be after the start time.";
    if (rescheduleForm.appointment_date === today) {
      const now = new Date();
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      if (startMinutes <= nowMinutes) return "Start time must be later than the current time.";
    }
    if (!rescheduleForm.reason.trim()) return "Please provide a reason for rescheduling.";

    return "";
  }

  async function rescheduleAppointment() {
    if (!appointment) return;

    const validationError = validateRescheduleForm();
    if (validationError) {
      setRescheduleError(validationError);
      return;
    }

    try {
      setRescheduling(true);
      setRescheduleError("");
      const response = await rescheduleCustomerAppointment(appointment.id, {
        ...rescheduleForm,
        reason: rescheduleForm.reason.trim(),
      });
      setAppointment(response.data);
      setRescheduleOpen(false);
      toast.success("Appointment rescheduled");
    } catch (error) {
      setRescheduleError(
        error instanceof ApiError
          ? error.message
          : "We could not reschedule this appointment. Please try again.",
      );
    } finally {
      setRescheduling(false);
    }
  }

  if (!appointment) {
    return <DetailPageSkeleton customer />;
  }

  const quoteItems = appointment.quotation?.items ?? [];
  const canApproveQuotation =
    !appointment.work_job &&
    appointment.status === CustomerStatus.Completed &&
    (!appointment.quotation?.expires_at || appointment.quotation.expires_at >= todayIsoDate()) &&
    quoteItems.some((item) => item.status === "for_acceptance") &&
    quoteItems.every((item) => item.status === "for_acceptance" || item.status === "approved");

  async function approveQuotation() {
    if (!appointment || !canApproveQuotation || approving) return;
    setApproving(true);

    try {
      const response = await approveCustomerQuotation(appointment.id, quoteItems.map((item) => item.id));
      setAppointment(response.data);
      toast.success("Quotation approved. You can now sign it.");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not approve the quotation. Try again.");
      if (error instanceof ApiError && error.status === 409) reload();
    } finally {
      setApproving(false);
    }
  }

  const quotationCanBeSigned =
    quoteItems.length > 0 &&
    quoteItems.every((item) => item.status === "approved") &&
    !statusIn(appointment.status, [CustomerStatus.Cancelled, CustomerStatus.NoShow]) &&
    (appointment.status !== CustomerStatus.Completed || !appointment.work_job) &&
    !statusIn(appointment.work_job?.status, [CustomerStatus.Cancelled, CustomerStatus.NoShow, CustomerStatus.Completed]);
  const quotationNeedsAction =
    canApproveQuotation || (quotationCanBeSigned && appointment.quotation?.signature_status !== "signed");
  const quotationCanBeDownloaded =
    !statusIn(appointment.status, [CustomerStatus.Cancelled, CustomerStatus.NoShow]) &&
    !statusIn(appointment.work_job?.status, [CustomerStatus.Cancelled, CustomerStatus.NoShow]);

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 py-1 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <button
            onClick={() => router.back()}
            className="mb-4 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Back
          </button>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="min-w-0 break-words text-2xl font-semibold tracking-tight sm:text-3xl">
              {appointment.appointment_number}
            </h1>
            <CustomerStatusBadge status={appointment.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{appointment.full_name}</p>
          {appointment.customer_change_cutoff_passed &&
            statusIn(appointment.status, [CustomerStatus.Pending, CustomerStatus.Confirmed, CustomerStatus.Rescheduled]) && (
              <p className="mt-2 text-sm text-muted-foreground">
                The deadline to cancel or reschedule was the day before your appointment, Philippine time.
              </p>
            )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <CustomerContactLocationSheet
            fullName={appointment.full_name}
            phoneNumber={appointment.phone_number}
            email={appointment.email}
            address={appointment.address}
            addressLat={appointment.address_lat}
            addressLng={appointment.address_lng}
          />
          <div className="flex flex-wrap gap-2">
            {appointment.status === "cancelled" ? (
              <Button
                asChild
                type="button"
                variant="outline"
                className="h-10 gap-2"
              >
                <Link
                  href={`/account/appointments/new?rebook=${appointment.id}`}
                >
                  <RotateCcw className="size-4" />
                  Rebook Appointment
                </Link>
              </Button>
            ) : appointment.can_edit ? (
              <Button
                asChild
                type="button"
                variant="outline"
                className="h-10 gap-2"
              >
                <Link href={`/account/appointments/${appointment.id}/edit`}>
                  <Pencil className="size-4" />
                  Edit Appointment
                </Link>
              </Button>
            ) : null}
            {appointment.can_reschedule && (
              <Dialog
                open={rescheduleOpen}
                onOpenChange={(open) => {
                  if (open) seedRescheduleForm();
                  setRescheduleOpen(open);
                }}
              >
                <DialogTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 gap-2"
                  >
                    <CalendarClock className="size-4" />
                    Reschedule
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle>Reschedule appointment</DialogTitle>
                    <DialogDescription>
                      Choose a new inspection schedule and tell SOG why you need
                      the change.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5 sm:col-span-3">
                      <Label htmlFor="reschedule-date">New date</Label>
                      <DateField
                        id="reschedule-date"
                        min={todayIsoDate()}
                        value={rescheduleForm.appointment_date}
                        onChange={(value) => updateRescheduleField("appointment_date", value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="reschedule-from">Time from</Label>
                      <Input
                        id="reschedule-from"
                        type="time"
                        value={rescheduleForm.appointment_time_from}
                        onChange={(event) => updateRescheduleField("appointment_time_from", event.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="reschedule-until">Time until</Label>
                      <Input
                        id="reschedule-until"
                        type="time"
                        value={rescheduleForm.appointment_time_until}
                        onChange={(event) => updateRescheduleField("appointment_time_until", event.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-3">
                      <Label htmlFor="reschedule-reason">Reason</Label>
                      <Textarea
                        id="reschedule-reason"
                        value={rescheduleForm.reason}
                        onChange={(event) => updateRescheduleField("reason", event.target.value)}
                        placeholder="Reason for rescheduling"
                        className="min-h-24 resize-none"
                      />
                    </div>
                    {rescheduleError && (
                      <p className="text-sm font-medium text-red-600 sm:col-span-3">
                        {rescheduleError}
                      </p>
                    )}
                  </div>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setRescheduleOpen(false)}
                      disabled={rescheduling}
                    >
                      Keep Current Schedule
                    </Button>
                    <Button
                      type="button"
                      disabled={rescheduling}
                      onClick={rescheduleAppointment}
                    >
                      {rescheduling ? "Rescheduling..." : "Confirm Reschedule"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
            {(appointment.status === "pending" ||
              appointment.status === "confirmed" ||
              appointment.status === "rescheduled") &&
              appointment.can_cancel && (
                <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
                  <DialogTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 gap-2 border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
                    >
                      <XCircle className="size-4" />
                      Cancel Appointment
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                      <DialogTitle>Cancel appointment?</DialogTitle>
                      <DialogDescription>
                        Please tell us why you want to cancel. This keeps the
                        team informed and helps with follow-up.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2">
                      <Textarea
                        value={reason}
                        onChange={(event) => {
                          setReason(event.target.value);
                          setCancelError("");
                        }}
                        placeholder="Reason for cancellation"
                        className="min-h-28 resize-none"
                      />
                      {cancelError && (
                        <p className="text-sm font-medium text-red-600">
                          {cancelError}
                        </p>
                      )}
                    </div>
                    <DialogFooter>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setCancelOpen(false)}
                        disabled={cancelling}
                      >
                        Keep Appointment
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        disabled={!reason.trim() || cancelling}
                        onClick={cancelAppointment}
                      >
                        {cancelling ? "Cancelling..." : "Confirm Cancel"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              )}
          </div>
        </div>
      </div>

      <CustomerRecordProgress
        title="Appointment progress"
        status={appointment.status}
        statusLabel={appointment.status_label}
        remarks={appointment.remarks}
        stages={appointmentStages.map((stage) => ({
          ...stage,
          fallbackTimestamp: stage.status === CustomerStatus.Pending ? appointment.created_at : undefined,
        }))}
      />

      <Tabs.Root value={activeTab} onValueChange={setActiveTab} className="mt-5 min-w-0">
        <CustomerRecordTabs
          label="Appointment details"
          tabs={appointmentTabs}
          attentionTab={quotationNeedsAction ? "quotation" : undefined}
        />

        <Tabs.Content value="overview" className={customerRecordTabPanelClass}>
          <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)]">
            <div className="min-w-0 space-y-4">
              <CustomerOrderNextStepCard
                appointment={appointment}
                canApproveQuotation={canApproveQuotation}
                onReviewQuotation={() => setActiveTab("quotation")}
              />
              <AppointmentInfoCard appointment={appointment} />
              {appointment.work_job && <LinkedWorkJobCard workJob={appointment.work_job} />}
            </div>
            <CustomerActivityLog
              remarks={appointment.remarks.slice(0, 3)}
              emptyDescription="Updates from your inspection request will appear here."
            />
          </div>
        </Tabs.Content>

        <Tabs.Content value="quotation" className={customerRecordTabPanelClass}>
          <CustomerQuoteSummary
            quotation={appointment.quotation}
            signerName={appointment.full_name}
            canSign={quotationCanBeSigned}
            canDownload={quotationCanBeDownloaded}
            onSigned={reload}
            onApprove={canApproveQuotation ? approveQuotation : undefined}
            approving={approving}
            appointment={appointment}
          />
        </Tabs.Content>

      </Tabs.Root>
    </>
  );
}

function LinkedWorkJobCard({
  workJob,
}: {
  workJob: NonNullable<CustomerAppointment["work_job"]>;
}) {
  return (
    <section className={`rounded-xl border bg-card p-5 ${customerRecordSurfaceClass}`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <BriefcaseBusiness className="size-4 text-primary" />
            <h2 className="text-xs font-semibold uppercase tracking-widest text-primary">
              Work Job Created
            </h2>
          </div>
          <p className="mt-2 text-sm font-medium text-slate-950">{workJob.work_job_number}</p>
          <p className="mt-1 text-xs text-slate-500">
            {workJob.scheduled_date
              ? `${workJob.scheduled_date} · ${formatTime(workJob.scheduled_time_from) || "-"}-${formatTime(workJob.scheduled_time_until) || "-"}`
              : "Schedule pending"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <CustomerStatusBadge status={workJob.status} />
          <Button asChild type="button" variant="outline" size="sm">
            <Link href={`/account/work-jobs/${workJob.id}`}>View Work Job</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
