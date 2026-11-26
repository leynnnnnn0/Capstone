import Link from "next/link";

export default function PrivacyNotice({ signature = false }: { signature?: boolean }) {
  return (
    <div className="rounded-lg border bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
      <p className="font-semibold text-foreground">Data privacy notice</p>
      <p className="mt-1">
        SOG Glass &amp; Aluminum collects {signature ? "your name and signature to record your approval and include it in the quotation" : "your contact, address, and appointment details to process your request and contact you about it"}.
        You may request access to or correction of your personal information and exercise your other rights under the Data Privacy Act of 2012, subject to applicable law.
        For privacy questions or requests, please <Link href="/contact" target="_blank" className="font-medium underline">contact SOG</Link>.
      </p>
    </div>
  );
}
