"use client";

import { BarPalette, barFill } from "@/components/charts/BarPalette";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import { dashboardRecords } from "@/components/dashboard/dashboard-records";
import { Bar, BarChart, CartesianGrid, Cell, Tooltip, XAxis, YAxis } from "recharts";
import { BriefcaseBusiness, CalendarCheck, CheckCircle2, ClipboardList } from "lucide-react";

import AdminAppointmentCalendar from "@/components/admin-appointments/AdminAppointmentCalendar";
import { AdminDashboardSkeleton } from "@/components/dashboard/AdminDashboardPage";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AdminSummaryCard, { type SummaryTone } from "@/components/admin/AdminSummaryCard";
import { ChartContainer, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import {
  Tooltip as UiTooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { fetchAdminAppointments } from "@/features/admin-appointments/admin-appointment-api";
import { adminStatusMeta, formatAdminDate, formatAdminTime } from "@/features/admin-appointments/admin-appointment-utils";
import type { AdminAppointment } from "@/features/admin-appointments/types";
import { fetchAdminWorkJobs } from "@/features/admin-work-jobs/admin-work-job-api";
import { formatWorkJobSchedule, workJobStatusLabel } from "@/features/admin-work-jobs/admin-work-job-utils";
import type { AdminWorkJob } from "@/features/admin-work-jobs/types";
import type { User } from "@/types/user";
import { useRealtimeRefresh } from "@/hooks/use-realtime";

const chartConfig = {
  count: { label: "Assigned", color: "var(--primary)" },
} satisfies ChartConfig;

export default function WorkerDashboardPage({ user }: { user: User | null }) {
  const [appointments, setAppointments] = useState<AdminAppointment[]>([]);
  const [workJobs, setWorkJobs] = useState<AdminWorkJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.all([
      dashboardRecords((page) => fetchAdminAppointments({ page, per_page: "250" })),
      dashboardRecords((page) => fetchAdminWorkJobs({ page, per_page: "250" })),
    ])
      .then(([appointmentResponse, workJobResponse]) => {
        if (!active) return;

        setAppointments(appointmentResponse);
        setWorkJobs(workJobResponse);
      })
      .catch(() => {
        // Keep the last successful snapshot until the next refresh.
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [revision]);

  useRealtimeRefresh(() => setRevision((value) => value + 1), ["appointment", "work_job"]);

  const metrics = useMemo(() => buildWorkerMetrics(appointments, workJobs), [appointments, workJobs]);

  if (loading) {
    return <AdminDashboardSkeleton />;
  }

  return (
    <div className="space-y-4 lg:space-y-5">
      <div>
        <h1 className="staff-overview-title font-semibold">Welcome back, {user?.first_name ?? "there"}</h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">Your assigned appointments, work jobs, progress, and calendar.</p>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <TooltipProvider>
          <div className="grid gap-3 sm:grid-cols-2">
          <MetricCard
            href="/dashboard/appointments?status=upcoming"
            title="Upcoming Appointments"
            value={metrics.upcomingAppointments.length}
            description="Assigned inspections ahead"
            icon={CalendarCheck}
            tooltip="Your confirmed appointments scheduled for today or later."
            tone="blue"
            className="staff-lead-metric h-full"
            style={{ backgroundColor: "#f16f1b", backgroundImage: "none", borderColor: "#d75c10" }}
          />
          <MetricCard
            href="/dashboard/work-jobs?status=upcoming"
            title="Upcoming Work Jobs"
            value={metrics.upcomingWorkJobs.length}
            description="Scheduled installation jobs"
            icon={BriefcaseBusiness}
            tooltip="Your confirmed or rescheduled work jobs scheduled for today or later."
            tone="blue"
            className="staff-lead-metric h-full"
            style={{ backgroundColor: "#f16f1b", backgroundImage: "none", borderColor: "#d75c10" }}
          />
          </div>
          <div className="grid grid-cols-2 gap-3">
          <MetricCard
            href="/dashboard/appointments?status=ongoing"
            title="Active Appointments"
            value={metrics.activeAppointments}
            description="Unfinished assigned inspections"
            icon={CalendarCheck}
            tooltip="Your appointments marked Confirmed, Rescheduled, On the Way, or In Progress, including overdue appointments."
            tone="mist"
          />
          <MetricCard
            href="/dashboard/work-jobs?status=ongoing"
            title="Active Work Jobs"
            value={metrics.activeWorkJobs}
            description="Unfinished assigned jobs"
            icon={BriefcaseBusiness}
            tooltip="Your work jobs marked Confirmed, Rescheduled, On the Way, or In Progress, including overdue jobs."
            tone="mist"
          />
          <MetricCard
            href="/dashboard/appointments?status=completed"
            title="Finished Appointments"
            value={metrics.finishedAppointments}
            description="Completed inspections"
            icon={CheckCircle2}
            tooltip="All appointments assigned to you and marked Completed, regardless of date."
            tone="light"
          />
          <MetricCard
            href="/dashboard/work-jobs?status=completed"
            title="Finished Work Jobs"
            value={metrics.finishedWorkJobs}
            description="Completed jobs"
            icon={ClipboardList}
            tooltip="All work jobs assigned to you and marked Completed, regardless of date."
            tone="slate"
          />
          </div>
        </TooltipProvider>
      </div>

      <div className="grid gap-3 xl:grid-cols-5">
        <Card className="relative xl:col-span-3">
          <CardHeader>
            <CardTitle className="text-sm sm:text-base"><Link href="/dashboard/calendar" className="after:absolute after:inset-0 hover:underline">Assigned Status</Link></CardTitle>
            <CardDescription>Current workload by progress state.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="staff-chart-panel">
              <ChartContainer config={chartConfig} className="h-[250px] w-full aspect-auto sm:h-[270px]">
                <BarChart data={metrics.statusChart} margin={{ left: 0, right: 8, top: 12 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="status" tickLine={false} axisLine={false} interval={0} angle={-25} textAnchor="end" height={65} tick={{ fontSize: 11 }} />
                  <YAxis width={28} allowDecimals={false} tickLine={false} axisLine={false} />
                  <Tooltip content={<ChartTooltipContent />} />
                  <BarPalette prefix="worker-status" />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {metrics.statusChart.map((_, index) => <Cell key={index} fill={barFill("worker-status", index)} />)}
                  </Bar>
                </BarChart>
              </ChartContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="relative xl:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm sm:text-base"><Link href="/dashboard/calendar" className="after:absolute after:inset-0 hover:underline">Today</Link></CardTitle>
            <CardDescription>Appointments and jobs scheduled for today.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {metrics.todayItems.length ? metrics.todayItems.map((item) => (
              <ScheduleItem key={item.href} {...item} />
            )) : (
              <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">No assigned work scheduled today.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        <ScheduleList href="/dashboard/appointments?status=upcoming" title="Upcoming Appointments" items={metrics.upcomingAppointments.slice(0, 6).map((appointment) => ({
          href: `/dashboard/appointments/${appointment.id}`,
          code: appointment.appointment_number,
          title: appointment.full_name,
          detail: `${formatAdminDate(appointment.appointment_date)} · ${formatAdminTime(appointment.appointment_time_from)} - ${formatAdminTime(appointment.appointment_time_until)}`,
        }))} />
        <ScheduleList href="/dashboard/work-jobs?status=upcoming" title="Upcoming Work Jobs" items={metrics.upcomingWorkJobs.slice(0, 6).map((job) => ({
          href: `/dashboard/work-jobs/${job.id}`,
          code: job.work_job_number,
          title: job.full_name,
          detail: formatWorkJobSchedule(job),
        }))} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm sm:text-base">My Calendar</CardTitle>
          <CardDescription>Only assigned appointments are shown.</CardDescription>
        </CardHeader>
        <CardContent>
          <AdminAppointmentCalendar
            appointments={appointments}
            defaultMode="workers"
            lockedMode="workers"
            fitToContainer
            compact
          />
        </CardContent>
      </Card>
    </div>
  );
}

function MetricCard({
  href,
  title,
  value,
  description,
  icon: Icon,
  tooltip,
  tone,
  className,
  style,
}: {
  href: string;
  title: string;
  value: number;
  description: string;
  icon: typeof CalendarCheck;
  tooltip: string;
  tone: SummaryTone;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <UiTooltip>
      <TooltipTrigger asChild>
        <Link href={href} className="block min-w-0 rounded-xl transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-primary">
          <AdminSummaryCard
            className={`h-full ${className ?? ""}`}
            style={style}
            label={title}
            value={value}
            icon={Icon}
            tone={tone}
            description={description}
          />
        </Link>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </UiTooltip>
  );
}

function ScheduleList({ href, title, items }: { href: string; title: string; items: ScheduleLine[] }) {
  return (
    <Card className="relative">
      <CardHeader>
        <CardTitle className="text-sm sm:text-base"><Link href={href} className="after:absolute after:inset-0 hover:underline">{title}</Link></CardTitle>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {items.length ? items.map((item) => <ScheduleItem key={item.href} {...item} />) : (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Nothing scheduled yet.</p>
        )}
      </CardContent>
    </Card>
  );
}

type ScheduleLine = {
  href: string;
  code: string;
  title: string;
  detail: string;
};

function ScheduleItem({ href, code, title, detail }: ScheduleLine) {
  return (
    <Link href={href} className="relative z-10 flex items-center justify-between gap-3 rounded-lg border px-2.5 py-2 hover:bg-muted/50 sm:px-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">{code}</p>
        <p className="mt-1 truncate text-sm font-medium">{title}</p>
        <p className="truncate text-xs text-muted-foreground">{detail}</p>
      </div>
      <span className="text-sm font-medium text-primary">Open</span>
    </Link>
  );
}

function buildWorkerMetrics(appointments: AdminAppointment[], workJobs: AdminWorkJob[]) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const upcomingAppointments = appointments
    .filter((item) => item.appointment_date && item.appointment_date >= today && item.status === "confirmed")
    .sort((a, b) => `${a.appointment_date}${a.appointment_time_from}`.localeCompare(`${b.appointment_date}${b.appointment_time_from}`));
  const upcomingWorkJobs = workJobs
    .filter((item) => item.scheduled_date && item.scheduled_date >= today && ["confirmed", "rescheduled"].includes(item.status))
    .sort((a, b) => `${a.scheduled_date}${a.scheduled_time_from}`.localeCompare(`${b.scheduled_date}${b.scheduled_time_from}`));

  const appointmentStatus = new Map<string, number>();
  appointments.forEach((item) => appointmentStatus.set(item.status, (appointmentStatus.get(item.status) ?? 0) + 1));
  workJobs.forEach((item) => appointmentStatus.set(item.status, (appointmentStatus.get(item.status) ?? 0) + 1));

  return {
    upcomingAppointments,
    upcomingWorkJobs,
    activeAppointments: appointments.filter((item) => ["confirmed", "rescheduled", "on_the_way", "in_progress"].includes(item.status)).length,
    activeWorkJobs: workJobs.filter((item) => ["confirmed", "rescheduled", "on_the_way", "in_progress"].includes(item.status)).length,
    finishedAppointments: appointments.filter((item) => item.status === "completed").length,
    finishedWorkJobs: workJobs.filter((item) => item.status === "completed").length,
    todayItems: [
      ...appointments
        .filter((item) => item.appointment_date === today && ["confirmed", "rescheduled", "on_the_way", "in_progress"].includes(item.status))
        .map((item) => ({
          href: `/dashboard/appointments/${item.id}`,
          code: item.appointment_number,
          title: item.full_name,
          detail: `${formatAdminTime(item.appointment_time_from)} - ${formatAdminTime(item.appointment_time_until)}`,
        })),
      ...workJobs
        .filter((item) => item.scheduled_date === today && ["confirmed", "rescheduled", "on_the_way", "in_progress"].includes(item.status))
        .map((item) => ({
          href: `/dashboard/work-jobs/${item.id}`,
          code: item.work_job_number,
          title: item.full_name,
          detail: `${formatAdminTime(item.scheduled_time_from)} - ${formatAdminTime(item.scheduled_time_until)}`,
        })),
    ],
    statusChart: Array.from(appointmentStatus.entries()).map(([status, count]) => ({
      status: adminStatusMeta[status as keyof typeof adminStatusMeta]?.label ?? workJobStatusLabel(status),
      count,
    })),
  };
}
