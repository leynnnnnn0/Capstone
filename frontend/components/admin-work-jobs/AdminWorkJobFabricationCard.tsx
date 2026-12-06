"use client";

import { useState } from "react";
import { CalendarDays, Check, Factory, Loader2, Pencil, TimerReset } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { updateWorkJobFabrication } from "@/features/admin-work-jobs/admin-work-job-api";
import type { AdminWorkJob } from "@/features/admin-work-jobs/types";
import {
  fabricationEtaLabel,
  fabricationStageIndex,
  fabricationStages,
  fabricationStatusOptions,
} from "@/features/customer/fabrication";
import type { CustomerFabricationStatus } from "@/features/customer/types";
import { todayIsoDate } from "@/lib/schemas/validation";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

const stageLabels: Partial<Record<CustomerFabricationStatus, string>> = {
  pending: "Planning",
  materials_preparation: "Preparing Materials",
  waiting_for_materials: "Waiting for Materials",
  queued: "Queued",
  in_progress: "Fabricating",
  quality_check: "Quality Check",
  ready_for_installation: "Ready for Installation",
};

type FormState = {
  status: CustomerFabricationStatus;
  expected_completion_date: string;
  notes: string;
};

export default function AdminWorkJobFabricationCard({
  workJob,
  onUpdated,
  canManage,
}: {
  workJob: AdminWorkJob;
  onUpdated: (workJob: AdminWorkJob) => void;
  canManage: boolean;
}) {
  const fabrication = workJob.fabrication;
  const canUpdateFabrication = canManage && fabrication.status !== "not_required";
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<FormState>(() => toForm(workJob));

  function openEditor() {
    if (!canUpdateFabrication) return;
    setForm(toForm(workJob));
    setError("");
    setOpen(true);
  }

  function setField<Key extends keyof FormState>(field: Key, value: FormState[Key]) {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
  }

  async function save() {
    if (!canUpdateFabrication) return;
    const needsEstimate = !["not_required", "ready_for_installation"].includes(form.status);

    if (needsEstimate && !form.expected_completion_date) {
      setError("Set an expected completion date so the customer knows when to check back.");
      return;
    }
    if (form.status === "on_hold" && !form.notes.trim()) {
      setError("Add a customer-visible reason before putting fabrication on hold.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const response = await updateWorkJobFabrication(workJob.id, {
        status: form.status,
        expected_completion_date: form.expected_completion_date || null,
        notes: form.notes.trim() || null,
      });
      onUpdated(response.data);
      setOpen(false);
      toast.success("Fabrication progress updated.");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Unable to update fabrication progress.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-lg border bg-card p-5 shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Factory className="size-4 text-primary" />
            <h2 className="text-xs font-semibold uppercase tracking-widest text-primary">
              Fabrication Progress
            </h2>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <p className="text-lg font-semibold tracking-tight text-foreground">{fabrication.status_label}</p>
            <Badge variant="outline">{fabrication.progress_percentage}%</Badge>
          </div>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {fabrication.description}
          </p>
        </div>
        {canUpdateFabrication && (
          <Button type="button" variant="outline" size="sm" className="shrink-0 gap-2" onClick={openEditor}>
            <Pencil className="size-3.5" />
            Update
          </Button>
        )}
      </div>

      {fabrication.status !== "not_required" && <FabricationStages status={fabrication.status} />}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <InfoTile icon={TimerReset} label="Customer ETA" value={fabricationEtaLabel(fabrication)} />
        <InfoTile
          icon={CalendarDays}
          label="Expected Completion"
          value={formatDate(fabrication.expected_completion_date)}
        />
      </div>

      {fabrication.notes && (
        <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50/70 px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-primary">Customer-visible update</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-700">{fabrication.notes}</p>
        </div>
      )}

      <Dialog open={open && canUpdateFabrication} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Update fabrication progress</DialogTitle>
            <DialogDescription>
              This status, estimate, and note are shown immediately in the customer portal.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Current stage</Label>
              <Select value={form.status} onValueChange={(value) => setField("status", value as CustomerFabricationStatus)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {fabricationStatusOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {form.status !== "not_required" && form.status !== "ready_for_installation" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="fabrication_expected_date">Expected completion date</Label>
                <DateField
                  id="fabrication_expected_date"
                  min={todayIsoDate()}
                  value={form.expected_completion_date}
                  onChange={(value) => setField("expected_completion_date", value)}
                />
                <p className="text-xs text-muted-foreground">The portal automatically turns this into “expected in 3 days,” “2 days,” and “1 day.”</p>
              </div>
            )}

            {form.status !== "not_required" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="fabrication_update_note">Customer-visible update</Label>
                <Textarea
                  id="fabrication_update_note"
                  value={form.notes}
                  onChange={(event) => setField("notes", event.target.value)}
                  className="min-h-28 resize-none"
                  maxLength={2000}
                  placeholder="What was completed, what happens next, or why the estimate changed."
                />
                <p className="text-right text-xs text-muted-foreground">{form.notes.length}/2000</p>
              </div>
            )}
          </div>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="button" onClick={save} disabled={saving}>
              {saving && <Loader2 className="size-4 animate-spin" />}
              Save Customer Update
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function FabricationStages({ status }: { status: CustomerFabricationStatus }) {
  const currentIndex = fabricationStageIndex(status);

  return (
    <div className="mt-5 overflow-x-auto">
      <ol aria-label="Fabrication stages" className="grid min-w-[42rem] grid-cols-7 py-2">
        {fabricationStages.map((stage, index) => {
          const current = index === currentIndex && status !== "on_hold";
          const complete = index < currentIndex || status === "ready_for_installation";

          return (
            <li key={stage} aria-current={current ? "step" : undefined} className="relative flex flex-col items-center gap-2 px-2 text-center">
              {index < fabricationStages.length - 1 && (
                <span aria-hidden="true" className={cn("absolute left-1/2 top-4 w-full border-t-2", complete ? "border-emerald-600" : "border-border")} />
              )}
              <span aria-hidden="true" className={cn(
                "relative grid size-8 place-items-center rounded-full border",
                complete ? "border-emerald-700 bg-emerald-700 text-white"
                  : current ? "border-primary bg-primary text-primary-foreground ring-2 ring-primary/20"
                    : "border-border bg-muted text-muted-foreground",
              )}>
                {complete ? <Check className="size-4" /> : <span className="size-1.5 rounded-full bg-current" />}
              </span>
              <span className={cn("text-xs leading-tight", current ? "font-semibold text-primary" : "text-muted-foreground")}>
                {stageLabels[stage] ?? stage}
                {complete && <span className="sr-only"> (complete)</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function toForm(workJob: AdminWorkJob): FormState {
  return {
    status: workJob.fabrication.status,
    expected_completion_date: workJob.fabrication.expected_completion_date ?? "",
    notes: workJob.fabrication.notes ?? "",
  };
}

function InfoTile({ icon: Icon, label, value }: { icon: typeof CalendarDays; label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-muted/30 px-3 py-3">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        <Icon className="size-3.5 text-primary" />
        {label}
      </div>
      <p className="mt-1 text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}

function formatDate(value?: string | null) {
  if (!value) return "Not set";

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-PH", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}
