"use client";

import { useMemo, useState } from "react";
import { AlertCircle, Banknote, ChevronDown, CreditCard, Loader2, WalletCards } from "lucide-react";
import { toast } from "sonner";
import { manualPaymentSchema } from "@/lib/schemas/manual-payment-schema";

import NumericInput from "@/components/form/NumericInput";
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
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { recordManualWorkJobPayment } from "@/features/admin-work-jobs/admin-work-job-api";
import type { AdminWorkJob } from "@/features/admin-work-jobs/types";
import { formatPeso } from "@/features/customer/customer-utils";
import { CustomerStatus } from "@/features/customer/status";
import type { CustomerPaymentMethod, CustomerPaymentType } from "@/features/customer/types";
import { zodIssuesToFieldErrors } from "@/lib/schemas/validation";
import { ApiError } from "@/lib/api";

type ManualPaymentForm = {
  type: CustomerPaymentType;
  method: Exclude<CustomerPaymentMethod, "paypal">;
  amount: string;
  paid_at: string;
  remarks: string;
};

type ManualPaymentErrors = Partial<Record<keyof ManualPaymentForm | "form", string>>;

const methodOptions: Array<{ value: ManualPaymentForm["method"]; label: string }> = [
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "other", label: "Other" },
];

export default function AdminWorkJobPaymentsCard({
  workJob,
  onUpdated,
}: {
  workJob: AdminWorkJob;
  onUpdated: (workJob: AdminWorkJob) => void;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<ManualPaymentForm>(() => defaultForm(workJob));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<ManualPaymentErrors>({});
  const summary = workJob.payment_summary;
  const payableTotal = summary.payable_total ?? summary.quotation_total;
  const awaitingApproval = Boolean(summary.awaiting_quotation_approval) && payableTotal <= 0;
  const estimatedTotal = summary.estimated_quotation_total ?? 0;
  const paymentNotRequired = Boolean(summary.payment_not_required);
  const paymentStatusLabel = paymentNotRequired ? "Covered" : awaitingApproval ? "Awaiting acceptance" : summary.is_fully_paid ? "Paid" : "Open";
  const hasAdjustments = Boolean(
    paymentNotRequired ||
    (summary.approved_charges_total ?? 0) > 0 ||
      (summary.discount_total ?? 0) > 0 ||
      (summary.pending_charges_total ?? 0) > 0,
  );
  const paidPayments = (workJob.payments ?? []).filter((payment) => payment.status === "paid");
  const options = useMemo(() => paymentTypeOptions(workJob), [workJob]);
  const canRecord = summary.can_accept_payment && workJob.status !== CustomerStatus.Cancelled;

  function openPaymentDialog() {
    setForm(defaultForm(workJob));
    setError(null);
    setFieldErrors({});
    setConfirmOpen(false);
    setOpen(true);
  }

  function setPaymentDialogOpen(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) setConfirmOpen(false);
  }

  function setField<K extends keyof ManualPaymentForm>(field: K, value: ManualPaymentForm[K]) {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined, form: undefined }));
    setError(null);
  }

  async function submit() {
    const parsed = manualPaymentSchema.safeParse(form);

    if (!parsed.success) {
      setFieldErrors(zodIssuesToFieldErrors<keyof ManualPaymentForm | "form">(parsed.error.issues));
      return;
    }

    setConfirmOpen(true);
  }

  async function recordPayment() {
    const parsed = manualPaymentSchema.safeParse(form);

    if (!parsed.success) {
      setConfirmOpen(false);
      setFieldErrors(zodIssuesToFieldErrors<keyof ManualPaymentForm | "form">(parsed.error.issues));
      return;
    }

    setSaving(true);
    setError(null);
    setFieldErrors({});

    const validated = parsed.data;

    try {
      const response = await recordManualWorkJobPayment(workJob.id, {
        type: validated.type,
        method: validated.method,
        amount: Number(validated.amount),
        paid_at: validated.paid_at,
        remarks: validated.remarks || undefined,
      });
      onUpdated(response.data);
      toast.success("Manual payment recorded successfully.");
      setConfirmOpen(false);
      setOpen(false);
    } catch (error) {
      const message = errorMessage(error);
      setError(message);
      toast.error(message);
      setConfirmOpen(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-lg border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <WalletCards className="size-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">Payments</h2>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {paymentNotRequired
              ? "This back job is covered by the original work job payment. Record only approved extra collections here."
              : "Track PayPal, cash, and bank transfer payments for this work job."}
          </p>
        </div>
        <Badge
          variant="outline"
          className={summary.is_fully_paid ? "border-transparent bg-emerald-600 text-white" : "border-transparent bg-amber-500 text-white"}
        >
          <span aria-hidden="true" className="size-1.5 rounded-full bg-current opacity-80" />
          {paymentStatusLabel}
        </Badge>
      </div>

      <div className="mt-4 grid grid-cols-3 items-center gap-2 rounded-lg border bg-muted/30 p-3 text-xs">
        <AmountTile label={awaitingApproval ? "Estimated total" : "Total"} value={awaitingApproval ? estimatedTotal : payableTotal} />
        <AmountTile label="Paid" value={summary.paid_amount} />
        <div>
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{awaitingApproval ? "Currently due" : "Balance"}</p>
          <Badge className={`mt-1 px-2.5 py-1 text-sm font-semibold tabular-nums ${summary.remaining_amount > 0 ? "border-transparent bg-primary text-primary-foreground" : summary.is_fully_paid ? "border-transparent bg-emerald-600 text-white" : "bg-muted text-foreground"}`}>
            {formatPeso(summary.remaining_amount)}
          </Badge>
        </div>
      </div>

      {hasAdjustments && (
        <div className="mt-3 rounded-lg border bg-muted/20 p-3 text-xs text-muted-foreground">
          <div className="flex justify-between gap-3">
            <span>{paymentNotRequired ? "Original quotation covered" : "Approved quotation"}</span>
            <span className="font-medium text-foreground">{formatPeso(summary.base_quotation_total ?? summary.quotation_total)}</span>
          </div>
          {paymentNotRequired && (summary.source_quotation_total ?? 0) > 0 && (
            <div className="mt-1 flex justify-between gap-3">
              <span>Original quoted value</span>
              <span className="font-medium text-foreground">{formatPeso(summary.source_quotation_total ?? 0)}</span>
            </div>
          )}
          {(summary.approved_charges_total ?? 0) > 0 && (
            <div className="mt-1 flex justify-between gap-3">
              <span>Additional approved charges</span>
              <span className="font-medium text-foreground">{formatPeso(summary.approved_charges_total ?? 0)}</span>
            </div>
          )}
          {(summary.discount_total ?? 0) > 0 && (
            <div className="mt-1 flex justify-between gap-3">
              <span>Discounts</span>
              <span className="font-medium text-emerald-600">-{formatPeso(summary.discount_total ?? 0)}</span>
            </div>
          )}
          {(summary.pending_charges_total ?? 0) > 0 && (
            <div className="mt-2 rounded-md bg-amber-50 px-2 py-1 text-amber-700">
              Pending charges not yet payable: {formatPeso(summary.pending_charges_total ?? 0)}
            </div>
          )}
        </div>
      )}

      {summary.down_payment_required && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          {awaitingApproval ? (
            <>Estimated down payment: {formatPeso(summary.estimated_down_payment_amount ?? 0)} ({summary.down_payment_percentage}%). Awaiting quotation acceptance; payment is not due yet.</>
          ) : payableTotal <= 0 ? (
            <>Down payment: {summary.down_payment_percentage}%. The amount will be available once a quotation is approved.</>
          ) : (
            <>Down payment target: {formatPeso(summary.down_payment_amount)} ({summary.down_payment_percentage}%).
              {summary.down_payment_remaining_amount > 0
                ? ` Remaining down payment: ${formatPeso(summary.down_payment_remaining_amount)}.`
                : " Down payment is complete."}
            </>
          )}
        </div>
      )}

      <Button
        type="button"
        className="mt-4 w-full gap-2"
        variant={canRecord ? "default" : "outline"}
        disabled={!canRecord}
        onClick={openPaymentDialog}
      >
        <Banknote className="size-4" />
        Record Manual Payment
      </Button>

      {!canRecord && (
        <p className="mt-2 text-xs text-muted-foreground">
          {payableTotal <= 0
            ? paymentNotRequired
              ? "No payment is required for this back job unless an approved extra charge is added."
              : "No approved payable quotation items yet."
            : summary.remaining_amount <= 0
              ? "This work job is fully paid."
              : "Payments are closed for this work job."}
        </p>
      )}

      {paidPayments.length > 0 && (
        <>
          <Separator className="my-4" />
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-md py-2 text-xs font-semibold text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              <span>Payment History <span className="ml-1 font-normal">({paidPayments.length})</span></span>
              <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-2 space-y-2">
            {paidPayments.map((payment) => (
              <div key={payment.id} className="rounded-lg border bg-muted/30 p-3 text-xs">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-foreground">{payment.type_label}</p>
                    <p className="mt-0.5 text-muted-foreground">
                      {payment.method_label}
                      {payment.creator?.full_name ? ` · by ${payment.creator.full_name}` : ""}
                    </p>
                  </div>
                  <p className="font-semibold text-emerald-600">{formatPeso(payment.amount)}</p>
                </div>
                {payment.remarks && (
                  <p className="mt-2 rounded-md bg-background px-2 py-1 text-muted-foreground">{payment.remarks}</p>
                )}
              </div>
            ))}
            </div>
          </details>
        </>
      )}

      <Dialog open={open} onOpenChange={setPaymentDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="size-4 text-primary" />
              Record payment
            </DialogTitle>
            <DialogDescription>
              Use this when the customer paid outside PayPal, such as cash or bank transfer.
            </DialogDescription>
          </DialogHeader>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              {error}
            </div>
          )}

          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label>Payment Type</Label>
              <Select
                value={form.type}
                onValueChange={(value) => {
                  const nextType = value as CustomerPaymentType;
                  const option = options.find((item) => item.value === nextType);
                  setFieldErrors((current) => ({ ...current, type: undefined, amount: undefined, form: undefined }));
                  setForm((current) => ({
                    ...current,
                    type: nextType,
                    amount: option ? String(option.amount) : current.amount,
                  }));
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {options.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label} · {formatPeso(option.amount)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldErrors.type && <p className="text-xs text-red-500">{fieldErrors.type}</p>}
            </div>

            <div className="grid gap-1.5">
              <Label>Method</Label>
              <Select
                value={form.method}
                onValueChange={(value) => setField("method", value as ManualPaymentForm["method"])}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {methodOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldErrors.method && <p className="text-xs text-red-500">{fieldErrors.method}</p>}
            </div>

            <div className="grid gap-1.5">
              <Label>Amount</Label>
              <NumericInput
                value={form.amount}
                decimalScale={2}
                onValueChange={(value) => setField("amount", value)}
              />
              {fieldErrors.amount && <p className="text-xs text-red-500">{fieldErrors.amount}</p>}
            </div>

            <div className="grid gap-1.5">
              <Label>Paid Date</Label>
              <DateField
                value={form.paid_at}
                onChange={(value) => setField("paid_at", value)}
              />
              {fieldErrors.paid_at && <p className="text-xs text-red-500">{fieldErrors.paid_at}</p>}
            </div>

            <div className="grid gap-1.5">
              <Label>Remarks</Label>
              <Textarea
                value={form.remarks}
                onChange={(event) => setField("remarks", event.target.value)}
                placeholder="Receipt number, collector name, or payment note."
                className="min-h-20 resize-none"
              />
              {fieldErrors.remarks && <p className="text-xs text-red-500">{fieldErrors.remarks}</p>}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={saving || Number(form.amount) <= 0} onClick={submit}>
              {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
              Save Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Record this payment?</AlertDialogTitle>
            <AlertDialogDescription>
              This will mark {formatPeso(Number(form.amount || 0))} as received for this work job.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={saving}
              onClick={(event) => {
                event.preventDefault();
                void recordPayment();
              }}
            >
              {saving ? "Saving..." : "Record Payment"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function defaultForm(workJob: AdminWorkJob): ManualPaymentForm {
  const option = paymentTypeOptions(workJob)[0];

  return {
    type: option?.value ?? "full_payment",
    method: "cash",
    amount: option ? String(option.amount) : "",
    paid_at: new Date().toISOString().slice(0, 10),
    remarks: "",
  };
}

function paymentTypeOptions(workJob: AdminWorkJob) {
  const summary = workJob.payment_summary;
  const options: Array<{ value: CustomerPaymentType; label: string; amount: number }> = [];

  if (!summary.can_accept_payment || summary.remaining_amount <= 0) return options;

  if (summary.down_payment_required && summary.down_payment_remaining_amount > 0) {
    options.push({
      value: "down_payment",
      label: "Down Payment",
      amount: summary.down_payment_remaining_amount,
    });
  }

  if (summary.next_due_type === "additional_charge") {
    options.push({
      value: "additional_charge",
      label: "Additional Charge",
      amount: summary.additional_charge_amount ?? summary.next_due_amount ?? summary.remaining_amount,
    });

    return options;
  }

  if (!summary.down_payment_required) {
    options.push({
      value: "full_payment",
      label: "Full Payment",
      amount: summary.remaining_amount,
    });
  } else if (summary.down_payment_remaining_amount <= 0) {
    options.push({
      value: "final_payment",
      label: "Final Payment",
      amount: summary.remaining_amount,
    });
  }

  if (
    summary.down_payment_required &&
    summary.down_payment_remaining_amount > 0 &&
    summary.remaining_amount > summary.down_payment_remaining_amount
  ) {
    options.push({
      value: "full_payment",
      label: "Full Payment",
      amount: summary.remaining_amount,
    });
  }

  return options;
}

function AmountTile({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 font-medium text-foreground">
        {formatPeso(value)}
      </p>
    </div>
  );
}

function errorMessage(error: unknown) {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;

  return "Payment could not be recorded.";
}
