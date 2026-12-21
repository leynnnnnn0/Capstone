"use client";

import { useId, useState } from "react";
import { ChevronDown, Pencil } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { QuoteCartItem } from "@/features/quotes/types";
import {
  computeItemTotal,
  displayedDimensionLimit,
  formatCurrency,
  isAreaUnit,
  isQuoteDraftReady,
  QUOTE_LIMITS,
} from "@/features/quotes/quote-utils";

export default function CheckoutItemEditor({
  item,
  onSave,
  onEditingChange,
}: {
  item: QuoteCartItem;
  onSave: (item: QuoteCartItem) => void;
  onEditingChange: (editing: boolean) => void;
}) {
  const panelId = useId();
  const [draft, setDraft] = useState(item);
  const [quantity, setQuantity] = useState(String(item.pieces));
  const [open, setOpen] = useState(false);
  const unit = draft.dimension_unit === "cm" ? "cm" : "m";
  const quantityValue = Number(quantity);
  const preview = { ...draft, pieces: quantityValue };
  const valid = Number.isInteger(quantityValue) && quantityValue >= 1 &&
    quantityValue <= QUOTE_LIMITS.pieces &&
    [draft.width, draft.height, draft.thickness].every((value) =>
      value === "" || (Number.isFinite(Number(value)) && Number(value) > 0)
    ) && isQuoteDraftReady(preview);

  function close() {
    setOpen(false);
    onEditingChange(false);
  }

  function changeDimension(field: "width" | "height" | "thickness", value: string) {
    setDraft((current) => ({
      ...current,
      [field]: value,
      size_mode: "custom",
      variant: null,
      source: undefined,
      measurement_segments: undefined,
      measurement_height: undefined,
    }));
  }

  return (
    <div className="mt-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Edit size and quantity for ${item.product.name}`}
        className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
        onClick={() => {
          if (open) {
            close();
            return;
          }
          const segments = item.measurement_segments;
          setDraft({
            ...item,
            width: segments?.length ? String(segments.reduce((sum, segment) => sum + segment, 0)) : item.width,
            height: item.height || String(item.measurement_height || ""),
          });
          setQuantity(String(item.pieces));
          setOpen(true);
          onEditingChange(true);
        }}
      >
        <Pencil className="size-3.5" aria-hidden="true" />
        Edit
        <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div
          id={panelId}
          role="region"
          aria-label={`Size and quantity for ${item.product.name}`}
          className="mt-1 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3"
          onKeyDown={(event) => {
            if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
              event.preventDefault();
              if (valid) {
                onSave(preview);
                close();
              }
            }
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            {(["width", "height", "thickness"] as const).map((field) => {
              const label = field === "thickness" ? "Depth (mm, optional)" : `${field === "width" ? "Width" : "Height"} (${unit})`;
              const max = field === "thickness" ? QUOTE_LIMITS.thicknessMillimeters :
                displayedDimensionLimit(field, draft.dimension_unit, draft.product.unit);
              return (
                <div key={field} className="min-w-0 space-y-1.5">
                  <Label htmlFor={`${panelId}-${field}`} className="text-xs">{label}</Label>
                  <Input
                    id={`${panelId}-${field}`}
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    max={max}
                    step="any"
                    value={draft[field]}
                    onChange={(event) => changeDimension(field, event.target.value)}
                    className="h-10 bg-white"
                  />
                </div>
              );
            })}
            <div className="space-y-1.5">
              <Label htmlFor={`${panelId}-quantity`} className="text-xs">Quantity</Label>
              <Input
                id={`${panelId}-quantity`}
                type="number"
                inputMode="numeric"
                min={1}
                max={QUOTE_LIMITS.pieces}
                step={1}
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                className="h-10 bg-white"
              />
            </div>
          </div>
          <p className="text-xs text-slate-500">
            {isAreaUnit(item.product.unit)
              ? "Width and height are required. Changing the size recalculates the estimate."
              : item.product.unit === "meter"
                ? "Width is required. Changing the length recalculates the estimate."
                : "This product is priced per piece or set. Size changes do not affect its unit price."}
          </p>
          {item.size_mode === "standard" && draft.size_mode === "custom" && (
            <p className="text-xs text-slate-500">Custom dimensions use the product’s base unit price instead of the standard size price.</p>
          )}
          <div className="flex items-center justify-between gap-2 text-sm" aria-live="polite">
            <span className="text-slate-600">Estimated item total</span>
            <strong className="text-primary">{valid ? formatCurrency(Math.round(computeItemTotal(preview))) : "—"}</strong>
          </div>
          {!valid && <p className="text-xs text-red-600">Enter valid measurements and a whole quantity from 1 to {QUOTE_LIMITS.pieces}. Maximum width is {displayedDimensionLimit("width", draft.dimension_unit, draft.product.unit)} {unit}, height is {displayedDimensionLimit("height", draft.dimension_unit, draft.product.unit)} {unit}, and depth is {QUOTE_LIMITS.thicknessMillimeters} mm.</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="min-h-10 rounded-lg border bg-white px-3 text-xs font-semibold" onClick={close}>Cancel</button>
            <button
              type="button"
              disabled={!valid}
              className="min-h-10 rounded-lg bg-primary px-3 text-xs font-semibold text-white disabled:opacity-50"
              onClick={() => {
                if (!valid) return;
                onSave(preview);
                close();
              }}
            >Save changes</button>
          </div>
        </div>
      )}
    </div>
  );
}
