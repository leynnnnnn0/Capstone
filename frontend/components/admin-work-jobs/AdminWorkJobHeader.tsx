"use client";

import AdminWorkJobReschedule from "./AdminWorkJobReschedule";
import { hasRole } from "@/features/auth/current-user-api";
import { useCurrentUser } from "@/hooks/use-current-user";
import Link from "next/link";
import { ExternalLink, Pencil } from "lucide-react";

import AdminWorkJobStatusBadge from "@/components/admin-work-jobs/AdminWorkJobStatusBadge";
import { AdminPageHeader } from "@/components/ui/admin-page-header";
import { Button } from "@/components/ui/button";
import type { AdminWorkJob } from "@/features/admin-work-jobs/types";

export default function AdminWorkJobHeader({ workJob, onUpdated }: { workJob: AdminWorkJob; onUpdated: (job: AdminWorkJob) => void }) {
  const { user } = useCurrentUser();
  const canReschedule = (hasRole(user, "admin") || hasRole(user, "owner")) && ["confirmed", "rescheduled"].includes(workJob.status);
  const canEdit = !["cancelled", "no_show"].includes(workJob.status);

  return (
    <AdminPageHeader
      backHref="/dashboard/work-jobs"
      backLabel="Back to work jobs"
      title={workJob.full_name}
      description="Review the job schedule, assigned team, fabrication progress, charges, and payments."
      actions={(
        <>
          <AdminWorkJobStatusBadge status={workJob.status} />
          {workJob.appointment_id && (
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link href={`/dashboard/appointments/${workJob.appointment_id}`}>
                From appointment
                <ExternalLink className="size-3" />
              </Link>
            </Button>
          )}
          {canReschedule && <AdminWorkJobReschedule workJob={workJob} onUpdated={onUpdated} />}
          {canEdit && (
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link href={`/dashboard/work-jobs/${workJob.id}/edit`}>
                <Pencil className="size-3.5" />
                Edit
              </Link>
            </Button>
          )}
        </>
      )}
    />
  );
}
