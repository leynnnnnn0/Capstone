import { customerStatusMeta } from "./customer-utils";

export const activityStatusStyles: Record<string, { dot: string; badge: string; label: string }> = Object.fromEntries(
  Object.entries(customerStatusMeta).map(([status, meta]) => [status, {
    label: meta.label,
    badge: meta.className,
    dot: meta.className.split(" ").find((className) => className.startsWith("bg-")) ?? "bg-slate-400",
  }]),
);

activityStatusStyles.on_going = activityStatusStyles.in_progress;
