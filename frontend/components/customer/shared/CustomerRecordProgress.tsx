import { Check } from "lucide-react";

import { formatCustomerDateTime } from "@/features/customer/customer-utils";
import { CustomerStatus } from "@/features/customer/status";
import type { CustomerRemark } from "@/features/customer/types";
import { cn } from "@/lib/utils";

export default function CustomerRecordProgress({
  title,
  status,
  statusLabel,
  showStatusLabel = true,
  stages,
  remarks,
}: {
  title: string;
  status: CustomerStatus;
  statusLabel: string;
  showStatusLabel?: boolean;
  stages: { status: CustomerStatus; label: string; fallbackTimestamp?: string }[];
  remarks: Pick<CustomerRemark, "action" | "created_at">[];
}) {
  if (status === CustomerStatus.Cancelled) return null;

  const paused = status === CustomerStatus.NoShow;
  const stageStatus = status === CustomerStatus.Rescheduled ? CustomerStatus.Confirmed : status;
  const currentIndex = stages.findIndex((stage) => stage.status === stageStatus);

  return (
    <section aria-label={title} className="@container rounded-xl border bg-card px-4 py-4 sm:px-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-sm font-semibold">{title}</h2>
        {showStatusLabel && (
          <p className={cn("text-sm font-medium", paused ? "text-rose-700" : "text-primary")}>{statusLabel}</p>
        )}
      </div>

      {!paused && (
        <ol className="flex flex-col @md:flex-row">
          {stages.map((stage, index) => {
            const current = index === currentIndex;
            const complete = index < currentIndex || status === CustomerStatus.Completed;
            const timestamp = current || complete
              ? remarks.find((remark) => remark.action === stage.status)?.created_at ?? stage.fallbackTimestamp
              : undefined;
            return (
              <li
                key={stage.status}
                aria-current={current ? "step" : undefined}
                className="relative flex min-h-16 min-w-0 items-start gap-3 pb-5 last:min-h-0 last:pb-0 @md:min-h-0 @md:flex-1 @md:flex-col @md:items-center @md:gap-0 @md:px-1 @md:pb-0 @md:text-center"
              >
                <div className="flex shrink-0 justify-center @md:w-full">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "relative z-10 grid size-7 shrink-0 place-items-center rounded-full border",
                      complete && "border-emerald-700 bg-emerald-700 text-white",
                      current && !complete && "border-primary bg-primary text-primary-foreground ring-2 ring-primary/20",
                      !current && !complete && "border-border bg-muted text-muted-foreground",
                    )}
                  >
                    {complete ? <Check className="size-4" /> : <span className="size-1.5 rounded-full bg-current" />}
                  </span>
                  {index < stages.length - 1 && (
                    <span aria-hidden="true" className={cn(
                      "absolute left-3.5 top-8 bottom-1 border-l-2 border-dotted @md:bottom-auto @md:left-[calc(50%+1.125rem)] @md:top-3.5 @md:w-[calc(100%-2.25rem)] @md:border-l-0 @md:border-t-2",
                      index < currentIndex ? "border-emerald-600" : "border-border",
                    )} />
                  )}
                </div>
                <div className="min-w-0 pt-0.5 @md:pt-0">
                <p className={cn("max-w-full break-words text-sm @md:mt-2", current ? "font-semibold text-primary" : "text-muted-foreground")}>
                  {stage.label}
                  {complete && !current && <span className="sr-only"> (complete)</span>}
                  {!complete && !current && <span className="sr-only"> (upcoming)</span>}
                </p>
                {timestamp && (
                  <time dateTime={timestamp} className="mt-1 text-[11px] leading-tight text-muted-foreground sm:text-xs">
                    {formatCustomerDateTime(timestamp)}
                  </time>
                )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
