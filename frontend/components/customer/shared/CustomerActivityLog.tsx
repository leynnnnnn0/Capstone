"use client";

import { customerRecordSurfaceClass } from "@/components/customer/shared/customer-surfaces";
import { useState } from "react";
import {
  CalendarClock,
  MessageSquare,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

import { activityStatusStyles } from "@/features/customer/activity-status-styles";
import type { CustomerRemark } from "@/features/customer/types";

const INITIAL_VISIBLE = 3;


export default function CustomerActivityLog({
  remarks,
  emptyDescription = "Updates from the SOG team will appear here.",
}: {
  remarks: CustomerRemark[];
  emptyDescription?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const newestRemarks = [...remarks].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.id - a.id,
  );

  const hasMore = remarks.length > INITIAL_VISIBLE;
  const visibleRemarks = expanded ? newestRemarks : newestRemarks.slice(0, INITIAL_VISIBLE);
  const hiddenCount = remarks.length - INITIAL_VISIBLE;

  return (
    <div className={`rounded-xl border bg-card p-5 ${customerRecordSurfaceClass}`}>
      <h2 className="mb-5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#608db9]">
        Activity Log
      </h2>

      {remarks.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <CalendarClock size={28} className="text-slate-400/60" />
          <p className="text-sm text-slate-500">No activity yet.</p>
          <p className="text-xs text-slate-400">{emptyDescription}</p>
        </div>
      ) : (
        <>
          <ol className="relative ml-2 space-y-0 border-l border-slate-200">
            {visibleRemarks.map((remark) => {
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
                      <div className="mt-1.5 flex items-start gap-1.5 rounded-xl border border-[#dce4ea] bg-[#f3f6f8] px-3 py-2">
                        <MessageSquare
                          size={12}
                          className="mt-0.5 shrink-0 text-slate-500"
                        />
                        <p className="min-w-0 wrap-anywhere text-xs leading-relaxed text-slate-900">
                          {remark.message}
                        </p>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>

          {hasMore && (
            <button
              onClick={() => setExpanded((prev) => !prev)}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              {expanded ? (
                <>
                  <ChevronUp size={13} />
                  Show less
                </>
              ) : (
                <>
                  <ChevronDown size={13} />
                  Show {hiddenCount} more{" "}
                  {hiddenCount === 1 ? "activity" : "activities"}
                </>
              )}
            </button>
          )}
        </>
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
