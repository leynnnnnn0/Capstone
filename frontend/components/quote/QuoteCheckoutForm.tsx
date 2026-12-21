"use client";

import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, Copy, Mail, Phone, Trash2 } from "lucide-react";
import { useState } from "react";
import type React from "react";

import PrivacyAcknowledgement from "@/components/privacy/PrivacyAcknowledgement";
import CheckoutItemEditor from "@/components/quote/CheckoutItemEditor";
import BookingScheduleFields from "@/components/booking/BookingScheduleFields";
import DisabledSubmitTooltip from "@/components/form/DisabledSubmitTooltip";
import NameInput from "@/components/form/NameInput";
import PhoneNumberInput from "@/components/form/PhoneNumberInput";
import LocationPicker from "@/components/landing/LocationPicker";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { minimumBookingDate } from "@/features/booking/booking-utils";
import { submitQuoteRequest } from "@/features/quotes/quote-api";
import { parseQuoteCheckout, validateQuoteCheckout } from "@/lib/schemas/quote-schema";
import type {
  AppointmentQuoteResponse,
  QuoteCartItem,
  QuoteCheckoutForm as QuoteCheckoutFields,
  QuoteFormErrors,
} from "@/features/quotes/types";
import {
  cartItemToPayload,
  computeItemTotal,
  formatCurrency,
  isAreaUnit,
  quoteDimensionLabel,
  quoteTotal,
  variantLabel,
} from "@/features/quotes/quote-utils";
import { toast } from "sonner";

function createDefaultForm(): QuoteCheckoutFields {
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
    appointment_date: minimumBookingDate(),
    appointment_time_from: "",
    appointment_time_until: "",
    travel_duration_minutes: 60,
    additional_notes: "",
    consent: false,
  };
}

export default function QuoteCheckoutForm({
  cart,
  onRemove,
  onUpdate,
  onBack,
  onSuccess,
}: {
  cart: QuoteCartItem[];
  onRemove: (id: string) => void;
  onUpdate: (item: QuoteCartItem) => void;
  onBack: () => void;
  onSuccess: () => void;
}) {
  const [data, setData] = useState<QuoteCheckoutFields>(() => createDefaultForm());
  const [errors, setErrors] = useState<QuoteFormErrors>({});
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<AppointmentQuoteResponse | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingCheckout, setPendingCheckout] = useState<QuoteCheckoutFields | null>(null);
  const [editingItemIds, setEditingItemIds] = useState<string[]>([]);
  const total = quoteTotal(cart);
  const submitDisabledReason = submitting
    ? "Your quote request is being submitted."
    : editingItemIds.some((id) => cart.some((item) => item.id === id))
      ? "Save or cancel your item changes before submitting."
    : !data.consent
      ? "Please agree to be contacted before submitting your quote request."
      : !privacyAcknowledged
        ? "Please read and acknowledge the privacy notice."
        : null;

  const setField = <K extends keyof QuoteCheckoutFields>(
    field: K,
    value: QuoteCheckoutFields[K],
  ) => {
    setData((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      delete next.form;
      return next;
    });
  };

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitDisabledReason) return;
    if (!privacyAcknowledged) return;

    const parsed = parseQuoteCheckout(data);
    const nextErrors = parsed.success ? {} : validateQuoteCheckout(data);
    if (cart.length === 0) nextErrors.items = "Add at least one product.";
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setPendingCheckout(parsed.success ? (parsed.data as QuoteCheckoutFields) : data);
    setConfirmOpen(true);
  }

  async function performSubmit() {
    if (!pendingCheckout) return;

    setSubmitting(true);
    setErrors({});

    try {
      const payloadData = pendingCheckout;
      const response = await submitQuoteRequest({
        ...payloadData,
        address_pinned: payloadData.address_pinned ?? "",
        address_lat: payloadData.address_lat ?? "",
        address_lng: payloadData.address_lng ?? "",
        additional_notes: payloadData.additional_notes ?? "",
        service_type: "quotation",
        items: cart.map(cartItemToPayload),
      });
      setSubmitted(response);
      setConfirmOpen(false);
      setPendingCheckout(null);
      toast.success("Quote request submitted successfully.");
      onSuccess();
    } catch (error) {
      if (error instanceof ApiError && error.errors) {
        setErrors(
          Object.entries(error.errors).reduce<QuoteFormErrors>((acc, [field, value]) => {
            acc[field as keyof QuoteFormErrors] = Array.isArray(value) ? value[0] : value;
            return acc;
          }, {}),
        );
        toast.error(error.message || "Unable to submit your quote request.");
      } else {
        setErrors({ form: "Unable to submit your quote request. Please try again." });
        toast.error("Unable to submit your quote request. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <section className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-12" aria-labelledby="quote-success-title">
        <div className="overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-[0_12px_48px_rgba(22,45,74,0.06)]">
          <div className="px-6 pb-7 pt-8 text-center sm:px-10 sm:pt-10">
            <div className="mx-auto mb-5 flex size-16 items-center justify-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/50">
              <CheckCircle2 className="size-8 text-emerald-600" aria-hidden="true" />
            </div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700">Request received</p>
            <h2 id="quote-success-title" className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Your quote request is in.</h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-500">Our team will reach out within 24 hours to confirm your free on-site inspection.</p>
            {submitted.status === "pending" && (
              <div role="status" className="mt-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-left">
                <Mail className="mt-0.5 size-5 shrink-0 text-amber-700" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-amber-950">Check your email to confirm your appointment</p>
                  <p className="mt-1 text-sm leading-6 text-amber-900">Your appointment is still pending. Open the confirmation email from SOG Glass &amp; Aluminum and click the confirmation link to confirm your appointment.</p>
                  <p className="mt-2 text-xs leading-5 text-amber-800">Can’t find the email? Check your spam or junk folder.</p>
                </div>
              </div>
            )}
            <div className="mt-7 rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Your reference number</p>
              <p className="mt-2 break-all font-mono text-xl font-semibold tracking-tight text-primary sm:text-2xl">{submitted.appointment_number}</p>
              <button
                type="button"
                className="mx-auto mt-3 inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-white hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(submitted.appointment_number);
                    toast.success("Reference number copied.");
                  } catch {
                    toast.error("Unable to copy. Please select and copy your reference number.");
                  }
                }}
              >
                <Copy className="size-3.5" aria-hidden="true" /> Copy reference number
              </button>
              <p className="mt-2 text-xs leading-5 text-slate-500">Keep this number to track your request.</p>
            </div>
          </div>
          <div className="border-t border-slate-100 px-6 py-6 sm:px-10">
            <h3 className="text-sm font-semibold text-slate-900">What happens next</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-primary"><Phone className="size-4" aria-hidden="true" /></span>
                <div><p className="text-sm font-medium text-slate-800">We’ll get in touch</p><p className="mt-1 text-xs leading-5 text-slate-500">We’ll review your request and confirm the details with you.</p></div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-primary"><CalendarDays className="size-4" aria-hidden="true" /></span>
                <div><p className="text-sm font-medium text-slate-800">Confirm your inspection</p><p className="mt-1 text-xs leading-5 text-slate-500">Your final quotation follows the site visit and measurement check.</p></div>
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href={`/track?ref=${encodeURIComponent(submitted.appointment_number)}`} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">Track your request <ArrowRight className="size-4" aria-hidden="true" /></Link>
              <Link href="/products" className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">Browse products</Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6">
        <button
          type="button"
          onClick={onBack}
          className="mb-4 rounded-lg bg-slate-100 px-3 py-1.5 text-[12px] font-bold text-slate-500 hover:bg-slate-200"
        >
          ← Back to Quote
        </button>
        <h2 className="mb-1.5 text-[24px] font-bold text-slate-900 sm:text-[28px]">
          Almost there
        </h2>
        <p className="text-[13px] text-slate-500 sm:text-[14px]">
          Fill in your details so we can schedule your free inspection.
        </p>
        <p className="mt-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-[12px] leading-relaxed text-primary">
          Your current total is an initial estimate only. The final quotation is
          subject to SOG approval after our team double-checks the measurements and
          site conditions during the ocular visit.
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <p className="mb-5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Your Contact Info
            </p>

            <div className="mb-4 grid grid-cols-2 gap-3">
              <FormField label="First Name" error={errors.first_name}>
                <NameInput value={data.first_name} onValueChange={(value) => setField("first_name", value)} placeholder="Juan" />
              </FormField>
              <FormField label="Last Name" error={errors.last_name}>
                <NameInput value={data.last_name} onValueChange={(value) => setField("last_name", value)} placeholder="Dela Cruz" />
              </FormField>
            </div>

            <FormField label="Phone / Viber" error={errors.phone_number}>
              <PhoneNumberInput value={data.phone_number} onValueChange={(value) => setField("phone_number", value)} />
            </FormField>

            <FormField label="Email" error={errors.email}>
              <Input type="email" value={data.email} onChange={(event) => setField("email", event.target.value)} placeholder="juan@example.com" />
            </FormField>

            <div className="mb-4">
              <Label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Address
              </Label>
              <LocationPicker
                error={errors.address}
                onLocationChange={({ address, pinned, lat, lng }) => {
                  setData((current) => ({
                    ...current,
                    address,
                    address_pinned: pinned,
                    address_lat: lat ? lat.toFixed(6) : "",
                    address_lng: lng ? lng.toFixed(6) : "",
                  }));
                  setErrors((current) => ({ ...current, address: undefined }));
                }}
              />
              {errors.address && <FieldError message={errors.address} />}
            </div>

            <BookingScheduleFields
              className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
              addressLat={data.address_lat}
              addressLng={data.address_lng}
              preferredDate={data.preferred_date}
              preferredTime={data.preferred_time}
              dateError={errors.preferred_date}
              timeError={errors.appointment_time_from || errors.preferred_time}
              onPreferredDateChange={(preferredDate, preferredTime) => {
                setData((current) => ({
                  ...current,
                  preferred_date: preferredDate,
                  preferred_time: preferredTime,
                }));
                setErrors((current) => {
                  const next = { ...current };
                  delete next.preferred_date;
                  delete next.preferred_time;
                  delete next.form;
                  return next;
                });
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

            <FormField label="Additional Notes">
              <Textarea
                rows={3}
                value={data.additional_notes}
                onChange={(event) => setField("additional_notes", event.target.value)}
                placeholder="Access instructions, special requests..."
                className="resize-none"
              />
            </FormField>

            <div className="mb-2 flex items-start gap-3">
              <Checkbox
                id="consent"
                checked={data.consent}
                onCheckedChange={(checked) => setField("consent", checked === true)}
              />
              <label htmlFor="consent" className="cursor-pointer text-[12px] leading-relaxed text-slate-500">
                I agree to be contacted via call, SMS, or email by SOG Glass & Aluminum
                regarding my appointment request and related services.
              </label>
            </div>
            <PrivacyAcknowledgement checked={privacyAcknowledged} onChange={setPrivacyAcknowledged} />
            {errors.consent && <FieldError message={errors.consent} />}
          </div>

          <div className="flex flex-col gap-4">
            <QuoteSummary
              cart={cart}
              total={total}
              onRemove={onRemove}
              onUpdate={onUpdate}
              onEditingChange={(id, editing) => setEditingItemIds((current) =>
                editing ? [...new Set([...current, id])] : current.filter((entry) => entry !== id)
              )}
            />

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <p className="mb-4 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                What happens next
              </p>
              {["We call you within 24 hours", "Free on-site inspection", "Final itemized quote", "Fabrication after approval"].map((item) => (
                <p key={item} className="mb-2 text-[12px] font-medium text-slate-600 last:mb-0">
                  {item}
                </p>
              ))}
            </div>

            {errors.items && <FieldError message={errors.items} />}
            {errors.form && <FieldError message={errors.form} />}

            <DisabledSubmitTooltip reason={submitDisabledReason}>
              <button
                type="submit"
                disabled={submitDisabledReason !== null}
                className="w-full rounded-xl bg-primary py-4 text-[14px] font-bold text-white transition-opacity disabled:pointer-events-none disabled:opacity-60"
              >
                {submitting ? "Submitting..." : "Submit Quote Request"}
              </button>
            </DisabledSubmitTooltip>
          </div>
        </div>
      </form>
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit this quote request?</AlertDialogTitle>
            <AlertDialogDescription>
              Please check that your selected items, contact details, and address
              are correct. After you submit, we’ll send you an email with
              instructions to confirm your appointment. Please check your inbox
              and spam folder.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>Review details</AlertDialogCancel>
            <AlertDialogAction
              disabled={submitting}
              onClick={(event) => {
                event.preventDefault();
                void performSubmit();
              }}
            >
              {submitting ? "Submitting..." : "Submit Request"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function QuoteSummary({
  cart,
  total,
  onRemove,
  onUpdate,
  onEditingChange,
}: {
  cart: QuoteCartItem[];
  total: number;
  onRemove: (id: string) => void;
  onUpdate: (item: QuoteCartItem) => void;
  onEditingChange: (id: string, editing: boolean) => void;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <p className="mb-4 text-[10px] font-bold uppercase tracking-widest text-slate-400">
        Order Summary
      </p>
      {cart.map((item) => (
        <div key={item.id} className="border-b border-slate-50 py-3 last:border-0">
        <div className="flex items-start justify-between">
          <div className="min-w-0 flex-1 pr-3">
            <p className="text-[13px] font-bold text-slate-900">{item.product.name}</p>
            {item.size_mode === "standard" && item.variant ? (
              <p className="text-[11px] font-semibold text-primary">{variantLabel(item.variant)}</p>
            ) : item.source === "ar" ? (
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold text-primary">AR measured item</p>
                <p className="text-[11px] text-slate-400">
                  {formatMeasurementSummary(item)}
                </p>
              </div>
            ) : item.width ? (
              <p className="text-[11px] text-slate-400">
                {quoteDimensionLabel(item)}
              </p>
            ) : null}
            <p className="text-[10px] text-slate-400">
              {item.pieces} pc{item.pieces === 1 ? "" : "s"}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <p className="text-[13px] font-extrabold text-primary">
              {formatCurrency(Math.round(computeItemTotal(item)))}
            </p>
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              className="inline-flex items-center gap-1 text-[10px] font-bold text-red-600 hover:underline"
              aria-label={`Remove ${item.product.name} from order summary`}
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              Remove
            </button>
          </div>
        </div>
        <CheckoutItemEditor
          item={item}
          onSave={onUpdate}
          onEditingChange={(editing) => onEditingChange(item.id, editing)}
        />
        </div>
      ))}
      <div className="mt-2 flex items-baseline justify-between border-t-2 border-slate-100 pt-4">
        <span className="text-[14px] font-bold text-slate-900">Estimated Total</span>
        <span className="text-[22px] font-extrabold text-primary">
          {formatCurrency(Math.round(total))}
        </span>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
        Estimate only. Final quotation is approved after measurements and site
        conditions are checked during the ocular visit.
      </p>
    </div>
  );
}

function formatMeasurementSummary(item: QuoteCartItem) {
  const segments = item.measurement_segments?.filter((segment) => segment > 0) ?? [];
  const unitMultiplier = item.dimension_unit === "cm" ? 1 : 100;
  const widthCm =
    (segments.length > 0
      ? segments.reduce((sum, segment) => sum + segment, 0)
      : Number(item.width || 0)) * unitMultiplier;
  const heightCm =
    Number(item.height || item.measurement_height || 0) * unitMultiplier;
  const formatCm = (value: number) =>
    `${new Intl.NumberFormat("en-PH", {
      maximumFractionDigits: 1,
    }).format(value)} cm`;

  if (item.source !== "ar") return quoteDimensionLabel(item);

  if (segments.length > 1) {
    return `${segments
      .map((segment) => formatCm(segment * unitMultiplier))
      .join(" + ")} × ${formatCm(heightCm)}`;
  }

  if (isAreaUnit(item.product.unit)) {
    return `${formatCm(widthCm)} × ${formatCm(heightCm)}`;
  }
  if (item.product.unit === "meter") return formatCm(widthCm);
  return heightCm > 0
    ? `${formatCm(widthCm)} × ${formatCm(heightCm)}`
    : formatCm(widthCm);
}

function FormField({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-4">
      <Label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
        {label}
      </Label>
      {children}
      {error && <FieldError message={error} />}
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1  text-red-500 text-[9px]">{message}</p>;
}
