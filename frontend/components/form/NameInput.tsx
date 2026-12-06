"use client";

import type { ComponentProps } from "react";

import { Input } from "@/components/ui/input";
import { sanitizePersonName } from "@/lib/schemas/validation";

type NameInputProps = Omit<ComponentProps<typeof Input>, "onChange" | "value"> & {
  value: string;
  onValueChange: (value: string) => void;
};

export default function NameInput({
  value,
  onValueChange,
  autoComplete = "given-name",
  inputMode = "text",
  ...props
}: NameInputProps) {
  return (
    <Input
      {...props}
      value={value}
      autoComplete={autoComplete}
      inputMode={inputMode}
      onChange={(event) => onValueChange(sanitizePersonName(event.target.value))}
    />
  );
}
