import Link from "next/link";

import CustomerRecordProgress from "@/components/customer/shared/CustomerRecordProgress";
import { CustomerStatus } from "@/features/customer/status";
import StatusBadge from "@/components/tracking/StatusBadge";
import type { TrackingResult } from "@/features/tracking/types";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  getStatus,
} from "@/features/tracking/tracking-utils";

export default function TrackingResultCard({ result }: { result: TrackingResult }) {
  const isWorkJob = result.type === "work_job";
  const status = getStatus(result.status);
  const scheduledDate = isWorkJob
    ? formatDateTime(result.scheduled_date, result.scheduled_time_from, result.scheduled_time_until)
    : result.appointment_date
      ? formatDateTime(result.appointment_date, result.appointment_time_from, result.appointment_time_until)
      : null;

  const infoItems = [
    ...(!isWorkJob && result.preferred_date
      ? [{ label: "Preferred Date", value: `${formatDate(result.preferred_date)} · ${result.preferred_time ?? ""}` }]
      : []),
    ...(scheduledDate ? [{ label: isWorkJob ? "Scheduled Date" : "Inspection Date", value: scheduledDate }] : []),
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <div className="overflow-hidden rounded-[1.5rem] border border-[#dce4ea] bg-white shadow-[0_24px_80px_rgba(22,45,74,0.09)]">
        <div className="flex flex-col gap-3 bg-[#162d4a] px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-6">
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-white/50">
              {isWorkJob ? "Work Job" : "Appointment"}
            </p>
            <p className="break-all text-base font-semibold tracking-wide text-white sm:text-2xl">
              {result.reference_number}
            </p>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-3 py-1.5 text-[11px] font-bold text-white">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: status.dot }} />
              {status.label}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-b border-[#dce4ea] px-4 py-5 sm:grid-cols-2 sm:gap-5 sm:px-8 sm:py-6">
          {infoItems.map((item) => (
            <div key={item.label}>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                {item.label}
              </p>
              <p className="break-words text-[13px] font-semibold leading-snug text-slate-800">
                {item.value}
              </p>
            </div>
          ))}
        </div>

        {result.has_quotation && result.items.length > 0 ? (
          <>
            <div className="border-b border-[#dce4ea] px-4 py-5 sm:px-8">
              <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Items ({result.items.length})
              </p>
              <div className="space-y-2.5">
                {result.items.map((item, index) => (
                  <div key={`${item.name}-${index}`} className="flex items-start justify-between gap-3 rounded-2xl border border-[#dce4ea] bg-[#f3f6f8] p-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-bold text-slate-900">{item.name}</p>
                      {item.size && <p className="mb-1 text-[11px] font-semibold text-primary">{item.size}</p>}
                      {item.options.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {item.options.map((option) => (
                            <span key={option} className="rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-semibold text-primary">
                              {option}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-slate-400">
                        {item.pieces} pc{item.pieces === 1 ? "" : "s"}
                      </p>
                      <p className="text-[13px] font-extrabold text-primary">
                        {formatCurrency(item.total_amount)}
                      </p>
                      {item.status && <StatusBadge status={item.status} />}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 bg-[#f3f6f8] px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
              <div className="space-y-2">
                {result.quotation_expires_at && (
                  <p className="text-[11px] font-semibold text-slate-600">
                    Valid until {formatDate(result.quotation_expires_at)}
                  </p>
                )}
                {result.quotation_notes && (
                  <p className="rounded-xl border border-amber-100 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-700">
                    {result.quotation_notes}
                  </p>
                )}
              </div>
              <div className="ml-auto text-right">
                {result.discount > 0 && (
                  <p className="text-[10px] font-semibold text-green-600">
                    Discount -{formatCurrency(result.discount)}
                  </p>
                )}
                <p className="text-[10px] text-slate-400">Total</p>
                <p className="text-2xl font-semibold text-[#2c5282]">
                  {formatCurrency(result.grand_total)}
                </p>
              </div>
            </div>
          </>
        ) : (
          <div className="px-4 py-5 sm:px-6">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
              <p className="mb-1 text-[13px] font-bold text-slate-800">Quotation Not Yet Available</p>
              <p className="text-[12px] leading-relaxed text-slate-500">
                Your detailed quotation will appear here once our team prepares it.
              </p>
            </div>
          </div>
        )}

        <div className="border-t border-[#dce4ea] px-4 py-5 sm:px-8 sm:py-6">
          {result.status === CustomerStatus.Cancelled || result.status === CustomerStatus.NoShow ? (
            <p className="text-sm font-semibold text-rose-700">{status.label}</p>
          ) : (
            <CustomerRecordProgress
              title={isWorkJob ? "Work job progress" : "Appointment progress"}
              status={(result.status === CustomerStatus.Reopened ? CustomerStatus.Confirmed : result.status) as CustomerStatus}
              statusLabel={status.label}
              remarks={result.remarks}
              stages={[
                { status: CustomerStatus.Pending, label: "Requested" },
                { status: CustomerStatus.Confirmed, label: "Confirmed" },
                { status: CustomerStatus.OnTheWay, label: "On the way" },
                { status: CustomerStatus.InProgress, label: "In progress" },
                { status: CustomerStatus.Completed, label: "Completed" },
              ]}
            />
          )}
          <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 text-center">
            <p className="text-sm leading-6 text-slate-600">
              View your appointments, quotations, and work job updates in one place.
            </p>
            <Link href="/login" className="mt-1 inline-flex min-h-9 items-center rounded-md px-2 text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              Log in to your account
            </Link>
          </div>
        </div>


      </div>
      <div className="mt-6 text-center">
        <Link href="/get-quote" className="text-[12px] font-bold text-primary hover:underline">
          Start a new quote
        </Link>
      </div>
    </div>
  );
}
