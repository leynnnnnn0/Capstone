"use client";

import {
  CalendarClock,
  MessageSquare,
} from "lucide-react";

import { activityStatusStyles } from "@/features/customer/activity-status-styles";
import type { CustomerRemark } from "@/features/customer/types";


export default function AdminActivityLog({
  remarks,
  emptyDescription = "Updates from the SOG team will appear here.",
}: {
  remarks: CustomerRemark[];
  emptyDescription?: string;
}) {
  const newestRemarks = [...remarks].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.id - a.id,
  );
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-5">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-primary">
          Activity Log
        </h2>
      </div>

      {remarks.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <CalendarClock size={28} className="text-slate-400/60" />
          <p className="text-sm text-slate-500">No activity yet.</p>
          <p className="text-xs text-slate-400">{emptyDescription}</p>
        </div>
      ) : (
        <ol className="relative ml-2 space-y-0 border-l border-slate-200">
          {newestRemarks.map((remark) => {
            const style = activityStatusStyles[remark.action] ?? {
              dot: "bg-slate-400",
              badge: "bg-slate-600 text-white",
              label: toTitleCase(remark.action),
            };

            return (
              <li key={remark.id} className="relative pb-6 pl-6 last:pb-0">
                <span
                  className={`absolute top-1 -left-[5px] h-2.5 w-2.5 rounded-full ring-2 ring-white ${style.dot}`}
                />
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize leading-none ${style.badge}`}
                    >
                      <span aria-hidden="true" className="size-1.5 rounded-full bg-white/85" />
                      {style.label}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {formatDateTime(remark.created_at)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    By{" "}
                    <span className="font-medium text-slate-950">
                      {remark.user?.full_name ?? "SOG Team"}
                    </span>
                  </p>
                  {remark.message && (
                    <div className="mt-1.5 flex items-start gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                      <MessageSquare
                        size={12}
                        className="mt-0.5 shrink-0 text-slate-500"
                      />
                      <p className="text-xs leading-relaxed text-slate-900">
                        {remark.message}
                      </p>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function toTitleCase(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
