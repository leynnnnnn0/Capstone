"use client";

import { Label } from "@/components/ui/label";
import { MultiSelect, type MultiSelectOption } from "@/components/ui/multi-select";
import type { AdminWorker } from "@/features/admin-appointments/types";

export default function WorkerMultiSelect({
  workers,
  value,
  onChange,
  label = "Assigned Staff",
  error,
  placeholder,
}: {
  workers: AdminWorker[];
  value: number[];
  onChange: (value: number[]) => void;
  label?: string;
  error?: string;
  placeholder?: string;
}) {
  const options: MultiSelectOption[] = workers.map((worker) => ({
    label: worker.full_name,
    value: String(worker.id),
  }));

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <MultiSelect
        options={options}
        defaultValue={value.filter((id) => workers.some((worker) => worker.id === id)).map(String)}
        onValueChange={(nextValue) => onChange(nextValue.map(Number))}
        placeholder={placeholder ?? (workers.length ? "Select staff" : "No available staff for this slot")}
        maxCount={3}
        hideSelectAll
        className="w-full"
      />
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
