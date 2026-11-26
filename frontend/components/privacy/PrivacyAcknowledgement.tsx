"use client";

import { Checkbox } from "@/components/ui/checkbox";
import PrivacyNoticeLink from "@/components/privacy/PrivacyNoticeLink";

export default function PrivacyAcknowledgement({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className="flex items-start gap-3 text-xs leading-relaxed text-muted-foreground">
      <Checkbox id="privacy-acknowledgement" checked={checked} onCheckedChange={(value) => onChange(value === true)} />
      <span><label htmlFor="privacy-acknowledgement" className="cursor-pointer">I have read and understood the </label><PrivacyNoticeLink />.</span>
    </div>
  );
}
