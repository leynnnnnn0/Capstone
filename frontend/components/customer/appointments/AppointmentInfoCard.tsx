import { customerRecordSurfaceClass } from "@/components/customer/shared/customer-surfaces";
import {
  CalendarDays,
  Clock,
  FileText,
  UserRoundCheck,
  Wrench,
} from "lucide-react";
import type { ComponentType } from "react";

import {
  formatCustomerDate,
  formatCustomerSchedule,
  formatCustomerTime,
} from "@/features/customer/customer-utils";
import type { CustomerAppointment } from "@/features/customer/types";

export default function AppointmentInfoCard({ appointment }: { appointment: CustomerAppointment }) {
  const serviceType =
    appointment.service_type === "other"
      ? appointment.service_type_other ?? "Other"
      : appointment.service_type;
  const inspectors = appointment.workers.length
    ? appointment.workers.map((worker) => worker.full_name).join(", ")
    : "Pending assignment";

  return (
    <div className={`rounded-xl border bg-card p-5 sm:p-6 ${customerRecordSurfaceClass}`}>
      <h2 className="mb-5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#608db9]">
        Visit &amp; Service Details
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Info icon={Wrench} label="Service Type" value={serviceType} />
        <Info
          icon={CalendarDays}
          label="Preferred Date"
          value={formatCustomerDate(appointment.status === "pending" ? appointment.appointment_date ?? appointment.preferred_date : appointment.preferred_date)}
        />
        <Info
          icon={Clock}
          label="Preferred Time"
          value={appointment.status === "pending" && appointment.appointment_time_from && appointment.appointment_time_until
            ? `${formatCustomerTime(appointment.appointment_time_from)} - ${formatCustomerTime(appointment.appointment_time_until)}`
            : appointment.preferred_time === "morning" ? "Morning (8 AM-12 PM)" : "Afternoon (1-5 PM)"}
        />
        {appointment.status !== "pending" && (
          <>
            <Info
              icon={CalendarDays}
              label="Confirmed Date"
              value={formatCustomerSchedule(
                appointment.appointment_date,
                appointment.appointment_time_from,
                appointment.appointment_time_until,
              )}
            />
            <Info icon={UserRoundCheck} label="Inspectors" value={inspectors} />
          </>
        )}
        {appointment.additional_notes && (
          <Info icon={FileText} label="Notes" value={appointment.additional_notes} wide />
        )}
      </div>
    </div>
  );
}

type IconComponent = ComponentType<{ className?: string }>;

function Info({
  icon: Icon,
  label,
  value,
  wide,
}: {
  icon: IconComponent;
  label: string;
  value: string;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "md:col-span-2" : ""}>
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        <Icon className="size-3.5 text-slate-500" />
        {label}
      </div>
      <p className="mt-1 text-sm font-normal leading-relaxed text-slate-950">{value}</p>
    </div>
  );
}
