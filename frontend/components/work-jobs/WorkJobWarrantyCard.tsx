"use client";

import { CalendarDays, Clock3, ShieldCheck, UserRoundCheck } from "lucide-react";

import { customerRecordSurfaceClass } from "@/components/customer/shared/customer-surfaces";
import { Badge } from "@/components/ui/badge";
import { formatCustomerDate } from "@/features/customer/customer-utils";
import { CustomerStatus } from "@/features/customer/status";
import type { CustomerWorkJob, CustomerWorkJobWarrantyStatus } from "@/features/customer/types";
import { cn } from "@/lib/utils";

const warrantyStatusClass: Record<CustomerWorkJobWarrantyStatus, string> = {
  active: "border-transparent bg-emerald-600 text-white",
  expired: "border-transparent bg-slate-600 text-white",
  voided: "border-transparent bg-red-600 text-white",
};

export default function WorkJobWarrantyCard({
  workJob,
  customer = false,
}: {
  workJob: CustomerWorkJob;
  customer?: boolean;
}) {
  const warranty = workJob.warranty;

  return (
    <section
      className={cn(
        "border bg-white p-5",
        customer
          ? `rounded-[1.5rem] border-[#dce4ea] ${customerRecordSurfaceClass}`
          : "rounded-lg border-slate-200 shadow-sm",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-primary" />
          <h2 className="text-xs font-semibold uppercase tracking-widest text-primary">
            Warranty Record
          </h2>
        </div>
        {warranty && !warranty.items?.length && (
          <Badge
            variant="outline"
            className={cn(
              "shrink-0 font-medium",
              warrantyStatusClass[warranty.status] ?? warrantyStatusClass.active,
            )}
          >
            <span aria-hidden="true" className="size-1.5 rounded-full bg-current opacity-80" />
            {warranty.status_label}
          </Badge>
        )}
      </div>

      {warranty ? (
        <div className="mt-4 space-y-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
              Warranty No.
            </p>
            <p className="mt-1 text-sm font-medium text-slate-950">
              {warranty.warranty_number ?? "Pending number"}
            </p>
          </div>

          {warranty.items?.length ? (
            <div className="space-y-4">
              {warranty.items.map((item) => (
                <div key={item.quotation_item_id} className="rounded-lg border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-slate-950">{item.name} <span className="text-slate-500">× {item.pieces}</span></p>
                    <Badge className={item.status === "inactive" ? "bg-slate-600 text-white" : warrantyStatusClass[item.status]}>
                      {item.status === "inactive" ? "No warranty" : item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                    </Badge>
                  </div>
                  {item.is_active && (
                    <>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <WarrantyInfo icon={CalendarDays} label="Starts" value={formatCustomerDate(item.starts_at)} />
                        <WarrantyInfo icon={Clock3} label="Expires" value={formatCustomerDate(item.expires_at)} />
                        <WarrantyInfo icon={ShieldCheck} label="Duration" value={`${item.duration_months} month${item.duration_months === 1 ? "" : "s"}`} />
                      </div>
                      {item.coverage && <WarrantyText label="Coverage" value={item.coverage} />}
                      {item.terms && <WarrantyText label="Terms" value={item.terms} />}
                    </>
                  )}
                </div>
              ))}
              <WarrantyInfo icon={UserRoundCheck} label="Issued By" value={warranty.issued_by?.full_name ?? "SOG Glass & Aluminum"} />
            </div>
          ) : (
          <>
          <div className="grid gap-3 sm:grid-cols-2">
            <WarrantyInfo
              icon={CalendarDays}
              label="Starts"
              value={formatCustomerDate(warranty.starts_at)}
            />
            <WarrantyInfo
              icon={Clock3}
              label="Expires"
              value={formatCustomerDate(warranty.expires_at)}
            />
            <WarrantyInfo
              icon={ShieldCheck}
              label="Duration"
              value={`${warranty.duration_months} month${warranty.duration_months === 1 ? "" : "s"}`}
            />
            <WarrantyInfo
              icon={UserRoundCheck}
              label="Issued By"
              value={warranty.issued_by?.full_name ?? "SOG Glass & Aluminum"}
            />
          </div>

          {warranty.coverage && (
            <WarrantyText label="Coverage" value={warranty.coverage} />
          )}
          {warranty.terms && <WarrantyText label="Terms" value={warranty.terms} />}
          </>
          )}
          {warranty.notes && <WarrantyText label="Notes" value={warranty.notes} />}
        </div>
      ) : (
        <p className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-xs leading-relaxed text-slate-600">
          {emptyWarrantyMessage(workJob)}
        </p>
      )}
    </section>
  );
}

function emptyWarrantyMessage(workJob: CustomerWorkJob) {
  if (workJob.is_back_job) {
    return "Refer to the original work job for each item’s warranty coverage and expiry date.";
  }

  if (workJob.status === CustomerStatus.Completed) {
    return "This completed job does not have a warranty record yet.";
  }

  return "Warranty coverage starts after the work job is completed.";
}

function WarrantyInfo({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof ShieldCheck;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        <Icon className="size-3.5 text-primary" />
        {label}
      </div>
      <p className="mt-1 text-sm font-normal text-slate-950">{value}</p>
    </div>
  );
}

function WarrantyText({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
        {label}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-slate-600">{value}</p>
    </div>
  );
}
