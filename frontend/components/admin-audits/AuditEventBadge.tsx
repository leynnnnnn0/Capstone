import { Badge } from "@/components/ui/badge";

export function formatAuditEvent(event: string) {
  return event.replace(/[_-]+/g, " ").trim().split(/\s+/).filter(Boolean)
    .map((word) => word.toLowerCase() === "otp" ? "OTP" : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export default function AuditEventBadge({ event }: { event: string }) {
  const name = event.toLowerCase();
  const color = name === "created" || name === "restored"
    ? "border-emerald-800 bg-emerald-800 text-white"
    : name === "updated"
      ? "border-blue-800 bg-blue-800 text-white"
      : name === "deleted" || name.includes("failed")
        ? "border-red-800 bg-red-800 text-white"
        : name.includes("logout")
          ? "border-slate-700 bg-slate-700 text-white"
          : name.includes("otp") || name.includes("challenge")
            ? "border-amber-800 bg-amber-800 text-white"
            : name.includes("login")
              ? "border-violet-800 bg-violet-800 text-white"
              : "border-slate-700 bg-slate-700 text-white";
  return <Badge variant="outline" className={color}>{formatAuditEvent(event)}</Badge>;
}
