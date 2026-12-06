"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

import AppointmentForm from "@/components/customer/appointments/AppointmentForm";
import CustomerPageHeader from "@/components/customer/shared/CustomerPageHeader";
import { FormPageSkeleton } from "@/components/ui/page-skeletons";
import { getCustomerAppointment } from "@/features/customer/customer-api";
import type { CustomerAppointment } from "@/features/customer/types";

export default function AppointmentEditPage({ appointmentId }: { appointmentId: string }) {
  const [appointment, setAppointment] = useState<CustomerAppointment | null>(null);

  useEffect(() => {
    getCustomerAppointment(appointmentId).then((response) => setAppointment(response.data));
  }, [appointmentId]);

  if (!appointment) {
    return <FormPageSkeleton />;
  }

  return (
    <>
      <CustomerPageHeader
        title={appointment.can_edit ? "Update your request." : "Editing is locked."}
        description={
          appointment.can_edit
            ? "Pending appointments can be edited before SOG confirms your inspection."
            : "This appointment is no longer pending, so changes must be coordinated with the SOG team."
        }
        action={
          <Button asChild variant="outline">
            <Link href={`/account/appointments/${appointment.id}`}>
              <ArrowLeft className="size-4" />
              Back to appointment
            </Link>
          </Button>
        }
      />

      {appointment.can_edit ? (
        <AppointmentForm appointment={appointment} />
      ) : (
        <div className="rounded-xl border bg-card p-8 text-sm font-medium text-muted-foreground">
          You cannot edit this appointment because its status is {appointment.status_label}.
        </div>
      )}
    </>
  );
}
