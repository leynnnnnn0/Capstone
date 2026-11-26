"use client";

import PrivacyNotice from "@/components/privacy/PrivacyNotice";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export default function PrivacyNoticeLink() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className="font-medium text-primary underline underline-offset-2">Privacy Notice</button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Privacy Notice</DialogTitle>
          <DialogDescription>How we use your appointment information.</DialogDescription>
        </DialogHeader>
        <PrivacyNotice />
      </DialogContent>
    </Dialog>
  );
}
