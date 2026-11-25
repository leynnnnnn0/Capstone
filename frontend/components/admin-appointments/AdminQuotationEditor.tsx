"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Calculator, FileText, Package, Plus, RotateCcw, StickyNote } from "lucide-react";

import AdminQuotationLineItemRow from "@/components/admin-appointments/AdminQuotationLineItemRow";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  createAppointmentQuotation,
  updateAppointmentQuotation,
} from "@/features/admin-appointments/admin-appointment-api";
import {
  customerItemsToLineItems,
  fmtPeso,
  lineItemToPayload,
  makeAdminLineItem,
  validateLineItems,
  type AdminLineItem,
} from "@/features/admin-appointments/admin-quotation-line-utils";
import type { AdminAppointment } from "@/features/admin-appointments/types";
import { fetchAllProducts } from "@/features/products/product-api";
import type { Product } from "@/features/products/types";

export default function AdminQuotationEditor({
  appointment,
  open,
  onOpenChange,
  onSaved,
}: {
  appointment: AdminAppointment;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const appointmentRef = useRef(appointment);

  const [products, setProducts] = useState<Product[]>([]);
  const [sheetContent, setSheetContent] = useState<HTMLDivElement | null>(null);
  const [items, setItems] = useState<AdminLineItem[]>([]);
  const [tab, setTab] = useState<"items" | "charges">("items");
  const [charges, setCharges] = useState<{ name: string; amount: string }[]>([]);
  const [notes, setNotes] = useState(appointment.quotation?.notes ?? "");
  const [expiresAt, setExpiresAt] = useState(appointment.quotation?.expires_at ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const grandTotal = useMemo(() => items.reduce((sum, item) => sum + Number(item.total_amount || 0), 0) + charges.reduce((sum, charge) => sum + (Number(charge.amount) || 0), 0), [items, charges]);

  useEffect(() => {
    appointmentRef.current = appointment;
  }, [appointment]);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setLoading(true);

    fetchAllProducts({ is_active: "1" })
      .then((activeProducts) => {
        if (cancelled) return;

        // Read the latest saved quotation when the sheet opens, but don't
        // reinitialize the user's draft when a background refresh replaces
        // the appointment object while the sheet is already open.
        const currentAppointment = appointmentRef.current;
        const quotedProducts = currentAppointment.quotation?.items
          .map((item) => item.product)
          .filter((product): product is Product => Boolean(product)) ?? [];
        const availableProducts = [...activeProducts];

        quotedProducts.forEach((product) => {
          if (!availableProducts.some((candidate) => candidate.id === product.id)) {
            availableProducts.push(product);
          }
        });

        setProducts(availableProducts);
        setItems(
          currentAppointment.quotation?.items.length
            ? customerItemsToLineItems(currentAppointment.quotation.items, availableProducts)
            : [makeAdminLineItem()],
        );
        setCharges((currentAppointment.quotation?.charges ?? []).map((charge) => ({ name: charge.name, amount: String(charge.amount) })));
        setTab("items");
        setNotes(currentAppointment.quotation?.notes ?? "");
        setExpiresAt(currentAppointment.quotation?.expires_at ?? "");
        setErrors({});
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // Reinitialize only when opening the sheet or switching appointments.
    // `appointment` itself changes during realtime refreshes and must not
    // reset the in-progress form.
  }, [appointment.id, open]);

  function updateItem(id: string, updates: Partial<AdminLineItem>) {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...updates } : item)));
    setErrors({});
  }

  function resetItems() {
    setItems(
      appointment.quotation?.items.length
        ? customerItemsToLineItems(appointment.quotation.items, products)
        : [makeAdminLineItem()],
    );
    setCharges((appointment.quotation?.charges ?? []).map((charge) => ({ name: charge.name, amount: String(charge.amount) })));
    setNotes(appointment.quotation?.notes ?? "");
    setExpiresAt(appointment.quotation?.expires_at ?? "");
    setErrors({});
  }

  async function save() {
    const nextErrors = validateLineItems(items);
    if (charges.some((charge) => !charge.name.trim() || charge.amount.trim() === "" || !Number.isFinite(Number(charge.amount)) || Number(charge.amount) < 0)) {
      nextErrors.charges = "Enter a name and a valid amount for each charge.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setTab(nextErrors.charges && Object.keys(nextErrors).length === 1 ? "charges" : "items");
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      const payload = items.map(lineItemToPayload);
      const chargePayload = charges.map((charge) => ({ name: charge.name.trim(), amount: Number(charge.amount) }));
      if (appointment.quotation) await updateAppointmentQuotation(appointment.quotation.id, payload, notes, expiresAt, chargePayload);
      else await createAppointmentQuotation(appointment.id, payload, notes, expiresAt, chargePayload);
      onSaved();
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent ref={setSheetContent} side="bottom" className="h-[86vh] overflow-hidden rounded-t-xl p-0 sm:max-w-none">
        <SheetHeader className="border-b px-6 py-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <SheetTitle className="flex items-center gap-2">
                <FileText className="size-4 text-primary" />
                {appointment.quotation ? "Edit Quotation" : "Create Quotation"}
              </SheetTitle>
              <SheetDescription>
                {appointment.quotation ? "Update line items, materials, and prices." : "Add line items, select materials, and compute prices."}
              </SheetDescription>
            </div>
            {grandTotal > 0 && (
              <div className="pr-12 text-right">
                <p className="text-xs text-muted-foreground">Grand Total</p>
                <p className="text-lg font-bold text-primary">₱{fmtPeso(grandTotal)}</p>
              </div>
            )}
          </div>
        </SheetHeader>

        {loading ? (
          <div className="space-y-4 px-6 py-5">
            <Skeleton className="h-16 w-full" />
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-20 w-full rounded-lg" />
            ))}
          </div>
        ) : (
          <div className="h-[calc(86vh-145px)] space-y-5 overflow-y-auto px-6 py-5">
            <div className="grid gap-4 md:grid-cols-[1fr_260px]">
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-semibold">
                  <StickyNote className="size-3.5" />
                  Quotation Notes
                </label>
                <Textarea
                  placeholder="Payment terms, delivery, warranty..."
                  rows={2}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  className="resize-none"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="quotation-expires-at" className="flex items-center gap-1.5 text-xs font-semibold">
                  <CalendarDays className="size-3.5" />
                  Expiration Date <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <DateField
                  id="quotation-expires-at"
                  value={expiresAt}
                  onChange={setExpiresAt}
                />
                <p className="text-[11px] text-muted-foreground">Leave blank if this quotation does not expire.</p>
              </div>
            </div>

            <Separator />

            <div role="tablist" aria-label="Quotation sections" className="flex gap-2 border-b">
              <button type="button" role="tab" aria-selected={tab === "items"} onClick={() => setTab("items")} className={`px-4 py-2 text-sm font-medium ${tab === "items" ? "border-b-2 border-primary text-primary" : "text-muted-foreground"}`}>Line Items ({items.length})</button>
              <button type="button" role="tab" aria-selected={tab === "charges"} onClick={() => setTab("charges")} className={`px-4 py-2 text-sm font-medium ${tab === "charges" ? "border-b-2 border-primary text-primary" : "text-muted-foreground"}`}>Charges ({charges.length})</button>
            </div>

            {tab === "items" ? <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Package className="size-4 text-primary" />
                  <span className="text-sm font-semibold">Line Items</span>
                  <Badge variant="outline">{items.length} item{items.length === 1 ? "" : "s"}</Badge>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => setItems((current) => [...current, makeAdminLineItem()])}>
                  <Plus className="mr-1.5 size-3.5" />
                  Add Item
                </Button>
              </div>

              {errors.items && <p className="text-xs text-destructive">{errors.items}</p>}

              <div className="space-y-3">
                {items.map((item, index) => (
                  <AdminQuotationLineItemRow
                    key={item.id}
                    item={item}
                    index={index}
                    products={products}
                    pickerContainer={sheetContent}
                    errors={errors}
                    onUpdate={updateItem}
                    onRemove={(id) => setItems((current) => current.filter((item) => item.id !== id))}
                  />
                ))}
              </div>
            </div>

            : <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div><p className="text-sm font-semibold">Charges</p><p className="text-xs text-muted-foreground">Add delivery, installation, or other fees to this quotation.</p></div>
                <Button type="button" variant="outline" size="sm" onClick={() => setCharges((current) => [...current, { name: "", amount: "" }])}><Plus className="mr-1.5 size-3.5" />Add Charge</Button>
              </div>
              {errors.charges && <p className="text-xs text-destructive">{errors.charges}</p>}
              {charges.length === 0 && <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">No charges added.</p>}
              {charges.map((charge, index) => <div key={index} className="grid items-end gap-3 rounded-lg border p-4 sm:grid-cols-[1fr_200px_auto]">
                <label className="space-y-1 text-xs font-semibold"><span>Charge name</span><Input value={charge.name} maxLength={255} placeholder="e.g. Installation" onChange={(event) => setCharges((current) => current.map((entry, i) => i === index ? { ...entry, name: event.target.value } : entry))} /></label>
                <label className="space-y-1 text-xs font-semibold"><span>Amount (₱)</span><Input type="number" min="0" step="0.01" value={charge.amount} onChange={(event) => setCharges((current) => current.map((entry, i) => i === index ? { ...entry, amount: event.target.value } : entry))} /></label>
                <Button type="button" variant="outline" onClick={() => setCharges((current) => current.filter((_, i) => i !== index))}>Remove</Button>
              </div>)}
            </div>}
            <PriceSummary items={items} charges={charges} />
          </div>
        )}

        <SheetFooter className="flex-row items-center justify-between border-t bg-background px-6 py-4">
          <Button type="button" variant="ghost" onClick={resetItems} disabled={saving}>
            <RotateCcw className="size-4" />
            Reset
          </Button>
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
            <Button type="button" onClick={save} disabled={saving || items.length === 0}>
              {saving ? "Saving..." : appointment.quotation ? "Update Quotation" : "Create Quotation"}
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function PriceSummary({ items, charges }: { items: AdminLineItem[]; charges: { name: string; amount: string }[] }) {
  const grandTotal = items.reduce((sum, item) => sum + Number(item.total_amount || 0), 0) + charges.reduce((sum, charge) => sum + (Number(charge.amount) || 0), 0);

  return (
    <div className="rounded-lg border bg-muted/40 p-4">
      <div className="mb-3 flex items-center gap-2">
        <Calculator className="size-4 text-primary" />
        <span className="text-sm font-semibold">Price Summary</span>
      </div>
      <div className="space-y-1.5">
        {items.map((item, index) => Number(item.total_amount) > 0 ? (
          <div key={item.id} className="flex justify-between text-sm">
            <span className="truncate text-muted-foreground">{index + 1}. {item.name || "Unnamed item"}</span>
            <span className="ml-2 shrink-0 font-medium">₱{fmtPeso(item.total_amount)}</span>
          </div>
        ) : null)}
        {charges.map((charge, index) => <div key={index} className="flex justify-between text-sm"><span className="text-muted-foreground">{charge.name || "Unnamed charge"}</span><span>₱{fmtPeso(Number(charge.amount) || 0)}</span></div>)}
        <Separator className="my-2" />
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">Grand Total</span>
          <span className="text-lg font-bold text-primary">₱{fmtPeso(grandTotal)}</span>
        </div>
      </div>
    </div>
  );
}
