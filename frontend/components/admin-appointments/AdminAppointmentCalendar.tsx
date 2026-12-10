"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import listPlugin from "@fullcalendar/list";
import interactionPlugin from "@fullcalendar/interaction";
import type { EventClickArg, EventContentArg } from "@fullcalendar/core";
import Link from "next/link";
import {
  BriefcaseBusiness,
  CalendarDays,
  Clock,
  FileText,
  MapPin,
  Maximize2,
  Minimize2,
  Phone,
  Users,
} from "lucide-react";

import AdminAppointmentStatusBadge from "@/components/admin-appointments/AdminAppointmentStatusBadge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { adminStatusMeta, formatAdminDate, formatAdminTime } from "@/features/admin-appointments/admin-appointment-utils";
import { fmtPeso } from "@/features/admin-appointments/admin-quotation-line-utils";
import type { AdminAppointment } from "@/features/admin-appointments/types";
import type { AdminWorkJob } from "@/features/admin-work-jobs/types";

export type CalendarMode = "appointments" | "work_jobs" | "workers";

type AdminAppointmentCalendarProps = {
  appointments: AdminAppointment[];
  workJobs?: AdminWorkJob[];
  defaultMode?: CalendarMode;
  lockedMode?: CalendarMode;
  fitToContainer?: boolean;
  fillHeight?: boolean;
  compact?: boolean;
  colorByStatus?: boolean;
  workerId?: number;
};

type CalendarRecordKind = "appointment" | "work_job";
type SelectedRecord = { kind: CalendarRecordKind; id: number } | null;
type WorkerColor = (typeof workerPalette)[number];
type WorkerLike = { id: number; full_name: string };
type SlotItem = {
  date: string | null | undefined;
  time_from: string | null | undefined;
  time_until: string | null | undefined;
  workers: WorkerLike[];
};

const workerPalette = [
  { bg: "bg-blue-100", border: "border-blue-500", text: "text-blue-800", dot: "bg-blue-500" },
  { bg: "bg-violet-100", border: "border-violet-500", text: "text-violet-800", dot: "bg-violet-500" },
  { bg: "bg-emerald-100", border: "border-emerald-500", text: "text-emerald-800", dot: "bg-emerald-500" },
  { bg: "bg-amber-100", border: "border-amber-500", text: "text-amber-800", dot: "bg-amber-500" },
  { bg: "bg-rose-100", border: "border-rose-500", text: "text-rose-800", dot: "bg-rose-500" },
  { bg: "bg-cyan-100", border: "border-cyan-500", text: "text-cyan-800", dot: "bg-cyan-500" },
];

const statusColors: Record<string, { bg: string; border: string; text: string; dot: string }> = {
  pending: { bg: "bg-amber-50", border: "border-amber-500", text: "text-amber-800", dot: "bg-amber-500" },
  confirmed: { bg: "bg-blue-50", border: "border-blue-500", text: "text-blue-800", dot: "bg-blue-500" },
  rescheduled: { bg: "bg-sky-50", border: "border-sky-500", text: "text-sky-800", dot: "bg-sky-500" },
  on_the_way: { bg: "bg-indigo-50", border: "border-indigo-500", text: "text-indigo-800", dot: "bg-indigo-500" },
  in_progress: { bg: "bg-violet-50", border: "border-violet-500", text: "text-violet-800", dot: "bg-violet-500" },
  completed: { bg: "bg-emerald-50", border: "border-emerald-500", text: "text-emerald-800", dot: "bg-emerald-500" },
  cancelled: { bg: "bg-red-50", border: "border-red-500", text: "text-red-800", dot: "bg-red-500" },
  reopened: { bg: "bg-sky-50", border: "border-sky-500", text: "text-sky-800", dot: "bg-sky-500" },
  no_show: { bg: "bg-red-50", border: "border-red-500", text: "text-red-800", dot: "bg-red-500" },
};

const fcClasses = `[&_.fc]:font-sans [&_.fc-button]:rounded-md [&_.fc-button]:border [&_.fc-button]:border-border [&_.fc-button]:bg-background [&_.fc-button]:px-2 [&_.fc-button]:py-1 [&_.fc-button]:text-[11px] [&_.fc-button]:font-medium [&_.fc-button]:text-foreground [&_.fc-button]:shadow-none sm:[&_.fc-button]:px-2.5 sm:[&_.fc-button]:text-xs [&_.fc-button-active]:!border-primary [&_.fc-button-active]:!bg-primary [&_.fc-button-active]:!text-primary-foreground [&_.fc-button-primary]:!border-border [&_.fc-button-primary]:!bg-background [&_.fc-button-primary]:!text-foreground [&_.fc-button-primary.fc-button-active]:!bg-primary [&_.fc-button-primary.fc-button-active]:!text-primary-foreground [&_.fc-button-primary:hover]:!bg-muted [&_.fc-col-header-cell]:py-1.5 [&_.fc-col-header-cell-cushion]:text-[10px] [&_.fc-col-header-cell-cushion]:font-semibold [&_.fc-col-header-cell-cushion]:tracking-wide [&_.fc-col-header-cell-cushion]:text-muted-foreground [&_.fc-col-header-cell-cushion]:uppercase [&_.fc-col-header-cell-cushion]:no-underline sm:[&_.fc-col-header-cell-cushion]:text-xs [&_.fc-day-today]:!bg-primary/5 [&_.fc-daygrid-day-number]:text-[11px] [&_.fc-daygrid-day-number]:font-semibold [&_.fc-daygrid-day-number]:text-foreground [&_.fc-daygrid-day-number]:no-underline sm:[&_.fc-daygrid-day-number]:text-xs [&_.fc-event]:cursor-pointer [&_.fc-event]:border-none [&_.fc-event]:bg-transparent [&_.fc-event]:shadow-none [&_.fc-scrollgrid]:border-border [&_.fc-scrollgrid-section>td]:border-border [&_.fc-timegrid-slot]:border-border [&_.fc-timegrid-slot-label-cushion]:text-[10px] [&_.fc-timegrid-slot-label-cushion]:text-muted-foreground sm:[&_.fc-timegrid-slot-label-cushion]:text-xs [&_.fc-toolbar-title]:font-semibold [&_.fc-toolbar-title]:text-foreground [&_td.fc-day]:border-border [&_th.fc-day]:border-border`;

export default function AdminAppointmentCalendar({
  appointments,
  workJobs = [],
  defaultMode = "appointments",
  lockedMode,
  fitToContainer = false,
  fillHeight = false,
  compact = false,
  colorByStatus = false,
  workerId,
}: AdminAppointmentCalendarProps) {
  const calendarRef = useRef<FullCalendar>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [rowHeights, setRowHeights] = useState<Record<string, number>>({});
  const rowDrag = useRef<{ time: string; y: number; height: number } | null>(null);
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
  const columnDrag = useRef<{ x: number; index: number; dates: string[]; widths: number[]; total: number } | null>(null);
  const [mode, setMode] = useState<CalendarMode>(defaultMode);
  const [isMobile, setIsMobile] = useState(false);
  const activeMode = lockedMode ?? mode;
  const [selectedRecord, setSelectedRecord] = useState<SelectedRecord>(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 639px)");
    const updateMobileLayout = () => setIsMobile(mediaQuery.matches);

    updateMobileLayout();
    mediaQuery.addEventListener("change", updateMobileLayout);

    return () => mediaQuery.removeEventListener("change", updateMobileLayout);
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !selectedRecord) setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isFullscreen, selectedRecord]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => calendarRef.current?.getApi().updateSize());
    return () => cancelAnimationFrame(frame);
  }, [isFullscreen, columnWidths, rowHeights]);

  const scheduledAppointments = useMemo(
    () => appointments.filter((appointment) => appointment.appointment_date && appointment.appointment_time_from && appointment.appointment_time_until),
    [appointments],
  );
  const scheduledWorkJobs = useMemo(
    () => workJobs.filter((workJob) => workJob.scheduled_date && workJob.scheduled_time_from && workJob.scheduled_time_until),
    [workJobs],
  );
  const scheduledItems = useMemo(
    () => [
      ...scheduledAppointments.map((appointment) => ({
        date: appointment.appointment_date,
        time_from: appointment.appointment_time_from,
        time_until: appointment.appointment_time_until,
        workers: workerId == null ? appointment.workers : appointment.workers.filter((worker) => worker.id === workerId),
      })),
      ...scheduledWorkJobs.map((workJob) => ({
        date: workJob.scheduled_date,
        time_from: workJob.scheduled_time_from,
        time_until: workJob.scheduled_time_until,
        workers: workerId == null ? workJob.workers : workJob.workers.filter((worker) => worker.id === workerId),
      })),
    ],
    [scheduledAppointments, scheduledWorkJobs, workerId],
  );

  const initialDate = scheduledItems[0]?.date ?? new Date().toISOString().slice(0, 10);
  const workerColorMap = useMemo(() => buildWorkerColorMap(scheduledItems), [scheduledItems]);
  const appointmentEvents = useMemo(() => toAppointmentEvents(scheduledAppointments), [scheduledAppointments]);
  const workJobEvents = useMemo(() => toWorkJobEvents(scheduledWorkJobs), [scheduledWorkJobs]);
  const workerEvents = useMemo(
    () => toWorkerEvents(scheduledAppointments, scheduledWorkJobs, workerColorMap, workerId),
    [scheduledAppointments, scheduledWorkJobs, workerColorMap, workerId],
  );
  const slotRange = useMemo(() => calendarSlotRange(scheduledItems), [scheduledItems]);
  const selectedAppointment = selectedRecord?.kind === "appointment"
    ? appointments.find((appointment) => appointment.id === selectedRecord.id) ?? null
    : null;
  const selectedWorkJob = selectedRecord?.kind === "work_job"
    ? workJobs.find((workJob) => workJob.id === selectedRecord.id) ?? null
    : null;
  const calendarMinWidth = isFullscreen || isMobile || fitToContainer
    ? "100%"
    : activeMode === "workers"
      ? Math.max(760, 7 * Math.max(maxConcurrentWorkerEvents(scheduledItems), 1) * 104)
      : 760;

  function handleEventClick(info: EventClickArg) {
    const kind = info.event.extendedProps.kind as CalendarRecordKind | undefined;
    const recordIds = info.event.extendedProps.record_ids as number[] | undefined;
    const recordId = recordIds?.[0] ?? Number(info.event.extendedProps.record_id ?? info.event.id);

    if (kind && recordId) setSelectedRecord({ kind, id: recordId });
  }

  return (
    <>
      <div className={isFullscreen
        ? "fixed inset-0 z-40 flex h-dvh min-w-0 max-w-full flex-col gap-3 overflow-x-hidden overflow-y-auto bg-background p-3 sm:p-6"
        : "flex h-full flex-col gap-3"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
        {!lockedMode && (
          <div className="flex items-center gap-2">
            <div className="inline-flex gap-1 rounded-lg border bg-muted p-1">
              <ModeButton active={activeMode === "appointments"} onClick={() => setMode("appointments")}>
                Appointments
              </ModeButton>
              <ModeButton active={activeMode === "work_jobs"} onClick={() => setMode("work_jobs")}>
                Work Jobs
              </ModeButton>
              <ModeButton active={activeMode === "workers"} onClick={() => setMode("workers")}>
                Staff Schedule
              </ModeButton>
            </div>
          </div>
        )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="ml-auto shrink-0 gap-2"
            aria-pressed={isFullscreen}
            onClick={() => setIsFullscreen((current) => !current)}
          >
            {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            {isFullscreen ? "Exit full screen" : "Full screen"}
          </Button>
        </div>

        <div className={`min-h-0 min-w-0 flex-1 ${isFullscreen || fillHeight || fitToContainer ? "overflow-hidden" : "overflow-auto"} rounded-xl border bg-card p-2 shadow-sm sm:p-3 ${fcClasses}`}>
          <style>{`
            .fc .fc-timegrid-slot { height: ${compact ? "1.45rem" : "1.7rem"} !important; }
            .fc .fc-timegrid-slot-label { position: relative; }
            ${Object.entries(rowHeights).map(([time, height]) => `.fc .fc-timegrid-slot[data-time="${time}"] { height: ${height}px !important; }`).join("\n")}
            .fc .fc-col-header-cell { position: relative; }
            .fc .fc-col-header-cell:last-child [role="separator"] { display: none; }
            ${Object.entries(columnWidths).map(([date, width]) => `
              .fc .fc-col-header-cell[data-date="${date}"],
              .fc .fc-timegrid-col[data-date="${date}"],
              .fc .fc-daygrid-day[data-date="${date}"] { width: ${width}% !important; }
            `).join("\n")}
            .fc .fc-toolbar.fc-header-toolbar {
              align-items: center;
              display: grid;
              gap: 0.5rem;
              grid-template-columns: 1fr auto;
              margin-bottom: ${compact ? "0.5rem" : "0.75rem"};
            }
            .fc .fc-toolbar-chunk { display: flex; flex-wrap: wrap; gap: 0.25rem; min-width: 0; }
            .fc .fc-toolbar-chunk:nth-child(2) { grid-column: 1 / -1; grid-row: 1; justify-content: flex-start; }
            .fc .fc-toolbar-chunk:nth-child(1) { grid-column: 1; grid-row: 2; }
            .fc .fc-toolbar-chunk:nth-child(3) { grid-column: 2; grid-row: 2; justify-content: flex-end; }
            .fc .fc-toolbar-title {
              font-size: clamp(1rem, 5vw, 1.25rem) !important;
              line-height: 1.15 !important;
              max-width: 100%;
              overflow-wrap: anywhere;
            }
            .fc .fc-button {
              min-height: 1.85rem !important;
              padding: 0.25rem 0.45rem !important;
            }
            .fc .fc-daygrid-day-events { min-height: 1.25rem; }
            .fc .fc-timegrid-event-harness { inset-inline-end: 0 !important; }
            .fc .fc-timegrid-event { margin-inline-end: 0 !important; }
            .fc .fc-event-main { min-width: 0; }
            @media (min-width: 640px) {
              .fc .fc-toolbar.fc-header-toolbar {
                display: flex;
                align-items: flex-start;
              }
              .fc .fc-toolbar-chunk:nth-child(1),
              .fc .fc-toolbar-chunk:nth-child(2),
              .fc .fc-toolbar-chunk:nth-child(3) {
                grid-column: auto;
                grid-row: auto;
              }
              .fc .fc-toolbar-title { font-size: 1.125rem !important; }
            }
          `}</style>
          <div className={isFullscreen || fillHeight ? "h-full w-full min-w-0" : undefined} style={{ minWidth: calendarMinWidth }}>
            <FullCalendar
              ref={calendarRef}
              key={`${activeMode}-${isMobile ? "list" : "calendar"}`}
              plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
              initialView={isMobile ? "listWeek" : "timeGridWeek"}
              initialDate={initialDate}
              headerToolbar={{
                left: "prev,next today",
                center: "title",
                right: isMobile ? "" : "dayGridMonth,timeGridWeek,timeGridDay,listWeek",
              }}
              datesSet={() => setColumnWidths({})}
              dayHeaderContent={(info) => (
                <div className="px-2">
                  {info.text}
                  {info.view.type !== "timeGridDay" && (
                    <span
                      role="separator"
                      aria-label={`Resize ${info.text} column`}
                      aria-orientation="vertical"
                      tabIndex={0}
                      title="Drag to resize column"
                      className="absolute inset-y-0 right-0 z-10 w-2 cursor-col-resize touch-none select-none border-r-2 border-transparent hover:border-primary focus:border-primary focus:outline-none"
                      onPointerDown={(event) => {
                        const header = event.currentTarget.closest("th");
                        const cells = Array.from(header?.parentElement?.querySelectorAll<HTMLElement>(".fc-col-header-cell") ?? []);
                        const index = cells.indexOf(header as HTMLElement);
                        if (index < 0 || index === cells.length - 1) return;
                        event.preventDefault();
                        const widths = cells.map((cell) => cell.getBoundingClientRect().width);
                        columnDrag.current = { x: event.clientX, index, dates: cells.map((cell) => cell.dataset.date!), widths, total: widths.reduce((sum, width) => sum + width, 0) };
                        event.currentTarget.setPointerCapture(event.pointerId);
                      }}
                      onPointerMove={(event) => {
                        const drag = columnDrag.current;
                        if (!drag) return;
                        const minimum = Math.min(70, (drag.widths[drag.index] + drag.widths[drag.index + 1]) / 3);
                        const delta = Math.max(minimum - drag.widths[drag.index], Math.min(event.clientX - drag.x, drag.widths[drag.index + 1] - minimum));
                        setColumnWidths(Object.fromEntries(drag.dates.map((date, index) => [date,
                          (drag.widths[index] + (index === drag.index ? delta : index === drag.index + 1 ? -delta : 0)) / drag.total * 100,
                        ])));
                      }}
                      onPointerUp={() => { columnDrag.current = null; }}
                      onPointerCancel={() => { columnDrag.current = null; }}
                      onLostPointerCapture={() => { columnDrag.current = null; }}
                      onKeyDown={(event) => {
                        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                        const header = event.currentTarget.closest("th");
                        const cells = Array.from(header?.parentElement?.querySelectorAll<HTMLElement>(".fc-col-header-cell") ?? []);
                        const index = cells.indexOf(header as HTMLElement);
                        if (index < 0 || index === cells.length - 1) return;
                        event.preventDefault();
                        const widths = cells.map((cell) => cell.getBoundingClientRect().width);
                        const total = widths.reduce((sum, width) => sum + width, 0);
                        const minimum = Math.min(70, (widths[index] + widths[index + 1]) / 3);
                        const delta = Math.max(minimum - widths[index], Math.min(event.key === "ArrowRight" ? 15 : -15, widths[index + 1] - minimum));
                        setColumnWidths(Object.fromEntries(cells.map((cell, position) => [cell.dataset.date!, (widths[position] + (position === index ? delta : position === index + 1 ? -delta : 0)) / total * 100])));
                      }}
                    />
                  )}
                </div>
              )}
              buttonText={{ today: "Today", month: "Month", week: "Week", day: "Day", list: "List" }}
              events={activeMode === "appointments" ? appointmentEvents : activeMode === "work_jobs" ? workJobEvents : workerEvents}
              eventContent={(info) => {
                if (activeMode === "workers") return <WorkerEventBlock info={info} colorByStatus={colorByStatus} />;
                if (activeMode === "work_jobs") return <WorkJobEventBlock info={info} onSelect={(id) => setSelectedRecord({ kind: "work_job", id })} />;
                return <AppointmentEventBlock info={info} onSelect={(id) => setSelectedRecord({ kind: "appointment", id })} />;
              }}
              eventClick={handleEventClick}
              slotMinTime={slotRange.min}
              slotMaxTime={slotRange.max}
              slotDuration="01:00:00"
              slotLabelContent={(info) => {
                const time = `${String(info.date.getHours()).padStart(2, "0")}:${String(info.date.getMinutes()).padStart(2, "0")}:00`;
                return (
                  <>
                    {info.text}
                    <span
                      role="separator"
                      aria-label={`Resize ${info.text} row`}
                      aria-orientation="horizontal"
                      tabIndex={0}
                      title="Drag to resize this time row"
                      className="absolute inset-x-0 bottom-0 z-10 h-2 cursor-row-resize touch-none select-none border-b-2 border-transparent hover:border-primary focus:border-primary focus:outline-none"
                      onPointerDown={(event) => {
                        event.preventDefault();
                        rowDrag.current = { time, y: event.clientY, height: event.currentTarget.closest("td")!.getBoundingClientRect().height };
                        event.currentTarget.setPointerCapture(event.pointerId);
                      }}
                      onPointerMove={(event) => {
                        const drag = rowDrag.current;
                        if (!drag) return;
                        const height = Math.max(28, Math.min(400, drag.height + event.clientY - drag.y));
                        setRowHeights((current) => ({ ...current, [drag.time]: height }));
                      }}
                      onPointerUp={() => { rowDrag.current = null; }}
                      onPointerCancel={() => { rowDrag.current = null; }}
                      onLostPointerCapture={() => { rowDrag.current = null; }}
                      onDoubleClick={() => setRowHeights((current) => {
                        const next = { ...current };
                        delete next[time];
                        return next;
                      })}
                      onKeyDown={(event) => {
                        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                        event.preventDefault();
                        const height = event.currentTarget.closest("td")!.getBoundingClientRect().height;
                        setRowHeights((current) => ({ ...current, [time]: Math.max(28, Math.min(400, height + (event.key === "ArrowDown" ? 15 : -15))) }));
                      }}
                    />
                  </>
                );
              }}
              eventMinHeight={24}
              eventShortHeight={20}
              height={isFullscreen || fillHeight ? "100%" : "auto"}
              nowIndicator
              allDaySlot={false}
              dayMaxEvents={false}
              slotEventOverlap={activeMode === "workers" ? false : true}
              expandRows={isFullscreen || fillHeight}
            />
          </div>
        </div>

        <CalendarLegend
          mode={activeMode}
          scheduledItems={scheduledItems}
          workerColorMap={workerColorMap}
          statusList={colorByStatus ? [...new Set([
            ...scheduledAppointments.filter((item) => item.workers.length > 0).map((item) => item.status),
            ...scheduledWorkJobs.filter((item) => item.workers.length > 0).map((item) => item.status),
          ])] : undefined}
        />
      </div>

      <AppointmentDetailsDrawer
        appointment={selectedAppointment}
        open={Boolean(selectedAppointment)}
        onOpenChange={(open) => !open && setSelectedRecord(null)}
      />
      <WorkJobDetailsDrawer
        workJob={selectedWorkJob}
        open={Boolean(selectedWorkJob)}
        onOpenChange={(open) => !open && setSelectedRecord(null)}
      />
    </>
  );
}

function ModeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all sm:px-3 sm:py-1.5 sm:text-sm ${
        active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function CalendarLegend({
  mode,
  scheduledItems,
  workerColorMap,
  statusList,
}: {
  mode: CalendarMode;
  scheduledItems: SlotItem[];
  workerColorMap: Map<number, WorkerColor>;
  statusList?: string[];
}) {
  if (mode === "workers" && !statusList) {
    return (
      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        {uniqueWorkers(scheduledItems).map((worker) => {
          const color = workerColorMap.get(worker.id) ?? workerPalette[0];
          return (
            <div key={worker.id} className="flex items-center gap-1.5">
              <span className={`size-2.5 rounded-full ${color.dot}`} />
              <span>{worker.full_name}</span>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
      {(statusList ?? ["pending", "confirmed", "rescheduled", "in_progress", "completed", "cancelled"]).map((status) => (
        <div key={status} className="flex items-center gap-1.5">
          <span className={`size-2.5 rounded-full ${(statusColors[status] ?? statusColors.pending).dot}`} />
          <span>{adminStatusMeta[status as keyof typeof adminStatusMeta]?.label ?? labelize(status)}</span>
        </div>
      ))}
    </div>
  );
}

function toAppointmentEvents(appointments: AdminAppointment[]) {
  return overlappingAppointmentGroups(appointments).map((group) => {
    const first = group[0];
    const start = minTime(group.map((appointment) => appointment.appointment_time_from));
    const end = maxTime(group.map((appointment) => appointment.appointment_time_until));

    return {
      id: `appointment-${group.map((appointment) => appointment.id).join("-")}`,
      title: group.length === 1 ? first.appointment_number : `${group.length} appointments`,
      start: `${first.appointment_date}T${start}`,
      end: `${first.appointment_date}T${end}`,
      extendedProps: {
        kind: "appointment" satisfies CalendarRecordKind,
        record_id: first.id,
        record_ids: group.map((appointment) => appointment.id),
        appointments: group,
        full_name: first.full_name,
        status: first.status,
        time_from: start,
        time_until: end,
      },
      backgroundColor: "transparent",
      borderColor: "transparent",
    };
  });
}

function toWorkJobEvents(workJobs: AdminWorkJob[]) {
  return overlappingWorkJobGroups(workJobs).map((group) => {
    const first = group[0];
    const start = minTime(group.map((workJob) => workJob.scheduled_time_from));
    const end = maxTime(group.map((workJob) => workJob.scheduled_time_until));

    return {
      id: `work-job-${group.map((workJob) => workJob.id).join("-")}`,
      title: group.length === 1 ? first.work_job_number : `${group.length} work jobs`,
      start: `${first.scheduled_date}T${start}`,
      end: `${first.scheduled_date}T${end}`,
      extendedProps: {
        kind: "work_job" satisfies CalendarRecordKind,
        record_id: first.id,
        record_ids: group.map((workJob) => workJob.id),
        workJobs: group,
        full_name: first.full_name,
        status: first.status,
        time_from: start,
        time_until: end,
      },
      backgroundColor: "transparent",
      borderColor: "transparent",
    };
  });
}

function toWorkerEvents(
  appointments: AdminAppointment[],
  workJobs: AdminWorkJob[],
  workerColorMap: Map<number, WorkerColor>,
  workerId?: number,
) {
  const appointmentEvents = appointments.flatMap((appointment) =>
    appointment.workers.filter((worker) => workerId == null || worker.id === workerId).map((worker) => ({
      id: `worker-${worker.id}-appointment-${appointment.id}`,
      title: appointment.appointment_number,
      start: `${appointment.appointment_date}T${appointment.appointment_time_from}`,
      end: `${appointment.appointment_date}T${appointment.appointment_time_until}`,
      extendedProps: {
        kind: "appointment" satisfies CalendarRecordKind,
        record_id: appointment.id,
        record_type_label: "Appointment",
        full_name: appointment.full_name,
        status: appointment.status,
        worker_name: worker.full_name,
        time_from: appointment.appointment_time_from,
        time_until: appointment.appointment_time_until,
        workerColor: workerColorMap.get(worker.id) ?? workerPalette[0],
      },
      backgroundColor: "transparent",
      borderColor: "transparent",
    })),
  );

  const workJobEvents = workJobs.flatMap((workJob) =>
    workJob.workers.filter((worker) => workerId == null || worker.id === workerId).map((worker) => ({
      id: `worker-${worker.id}-work-job-${workJob.id}`,
      title: workJob.work_job_number,
      start: `${workJob.scheduled_date}T${workJob.scheduled_time_from}`,
      end: `${workJob.scheduled_date}T${workJob.scheduled_time_until}`,
      extendedProps: {
        kind: "work_job" satisfies CalendarRecordKind,
        record_id: workJob.id,
        record_type_label: workJob.is_back_job ? "Back Job" : "Work Job",
        full_name: workJob.full_name,
        status: workJob.status,
        worker_name: worker.full_name,
        time_from: workJob.scheduled_time_from,
        time_until: workJob.scheduled_time_until,
        workerColor: workerColorMap.get(worker.id) ?? workerPalette[0],
      },
      backgroundColor: "transparent",
      borderColor: "transparent",
    })),
  );

  return [...appointmentEvents, ...workJobEvents];
}

function AppointmentDetailsDrawer({
  appointment,
  open,
  onOpenChange,
}: {
  appointment: AdminAppointment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const quoteTotal = approvedQuoteTotal(appointment?.quotation?.items);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto p-3 sm:max-w-md">
        {appointment && (
          <>
            <SheetHeader className="text-left">
              <SheetTitle className="text-base">{appointment.appointment_number}</SheetTitle>
              <SheetDescription>{appointment.full_name}</SheetDescription>
            </SheetHeader>

            <div className="mt-6 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <AdminAppointmentStatusBadge status={appointment.status} />
                <Button asChild size="sm">
                  <Link href={`/dashboard/appointments/${appointment.id}`}>View Appointment</Link>
                </Button>
              </div>

              <ScheduleDetails
                date={appointment.appointment_date}
                timeFrom={appointment.appointment_time_from}
                timeUntil={appointment.appointment_time_until}
                phone={appointment.phone_number}
                address={appointment.address}
              />

              <WorkersPanel workers={appointment.workers} />
              <QuotationPanel total={quoteTotal} itemCount={appointment.quotation?.items.length ?? 0} />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function WorkJobDetailsDrawer({
  workJob,
  open,
  onOpenChange,
}: {
  workJob: AdminWorkJob | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const quoteTotal = approvedQuoteTotal(workJob?.quotation?.items);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto p-3 sm:max-w-md">
        {workJob && (
          <>
            <SheetHeader className="text-left">
              <SheetTitle className="text-base">{workJob.work_job_number}</SheetTitle>
              <SheetDescription>{workJob.full_name}</SheetDescription>
            </SheetHeader>

            <div className="mt-6 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <AdminAppointmentStatusBadge status={workJob.status} />
                <Button asChild size="sm">
                  <Link href={`/dashboard/work-jobs/${workJob.id}`}>View Work Job</Link>
                </Button>
              </div>

              <div className="rounded-lg border p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">
                  <BriefcaseBusiness className="size-4" />
                  {workJob.is_back_job ? "Back Job" : "Work Job"}
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {workJob.appointment?.appointment_number
                    ? `Linked to ${workJob.appointment.appointment_number}`
                    : "Standalone scheduled work."}
                </p>
              </div>

              <ScheduleDetails
                date={workJob.scheduled_date}
                timeFrom={workJob.scheduled_time_from}
                timeUntil={workJob.scheduled_time_until}
                phone={workJob.phone_number}
                address={workJob.address}
              />

              <WorkersPanel workers={workJob.workers} />
              <QuotationPanel total={quoteTotal} itemCount={workJob.quotation?.items.length ?? 0} />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function ScheduleDetails({
  date,
  timeFrom,
  timeUntil,
  phone,
  address,
}: {
  date: string | null | undefined;
  timeFrom: string | null | undefined;
  timeUntil: string | null | undefined;
  phone: string | null | undefined;
  address: string | null | undefined;
}) {
  return (
    <div className="space-y-3 rounded-lg border p-4 text-sm">
      <Detail icon={CalendarDays} label="Date" value={formatAdminDate(date)} />
      <Detail icon={Clock} label="Time" value={`${formatAdminTime(timeFrom)} - ${formatAdminTime(timeUntil)}`} />
      <Detail icon={Phone} label="Phone" value={phone ?? "-"} />
      <Detail icon={MapPin} label="Address" value={address ?? "-"} />
    </div>
  );
}

function WorkersPanel({ workers }: { workers: WorkerLike[] }) {
  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">
        <Users className="size-4" />
        Assigned Staff
      </div>
      {workers.length ? (
        <div className="flex flex-wrap gap-2">
          {workers.map((worker) => (
            <span key={worker.id} className="rounded-full bg-muted px-3 py-1 text-xs">
              {worker.full_name}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No staff assigned yet.</p>
      )}
    </div>
  );
}

function QuotationPanel({ total, itemCount }: { total: number; itemCount: number }) {
  return (
    <div className="rounded-lg border p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">
          <FileText className="size-4" />
          Quotation
        </div>
        <span className="text-sm font-semibold">₱{fmtPeso(total)}</span>
      </div>
      <Separator className="my-3" />
      <p className="text-sm text-muted-foreground">
        {itemCount ? `${itemCount} item${itemCount === 1 ? "" : "s"} attached` : "No quotation attached."}
      </p>
    </div>
  );
}

function Detail({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof CalendarDays;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 size-4 text-primary" />
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-sm">{value || "-"}</p>
      </div>
    </div>
  );
}

function AppointmentEventBlock({
  info,
  onSelect,
}: {
  info: EventContentArg;
  onSelect: (id: number) => void;
}) {
  const props = info.event.extendedProps as {
    appointments?: AdminAppointment[];
    status: string;
    full_name: string;
    time_from: string;
    time_until: string;
  };
  const group = props.appointments ?? [];
  return (
    <GroupedEventBlock
      info={info}
      group={group}
      getId={(appointment) => appointment.id}
      getNumber={(appointment) => appointment.appointment_number}
      getName={(appointment) => appointment.full_name}
      getStatus={(appointment) => appointment.status}
      status={props.status}
      fullName={props.full_name}
      timeFrom={props.time_from}
      timeUntil={props.time_until}
      onSelect={onSelect}
    />
  );
}

function WorkJobEventBlock({
  info,
  onSelect,
}: {
  info: EventContentArg;
  onSelect: (id: number) => void;
}) {
  const props = info.event.extendedProps as {
    workJobs?: AdminWorkJob[];
    status: string;
    full_name: string;
    time_from: string;
    time_until: string;
  };
  const group = props.workJobs ?? [];
  return (
    <GroupedEventBlock
      info={info}
      group={group}
      getId={(workJob) => workJob.id}
      getNumber={(workJob) => workJob.work_job_number}
      getName={(workJob) => workJob.full_name}
      getStatus={(workJob) => workJob.status}
      status={props.status}
      fullName={props.full_name}
      timeFrom={props.time_from}
      timeUntil={props.time_until}
      onSelect={onSelect}
    />
  );
}

function GroupedEventBlock<T>({
  info,
  group,
  getId,
  getNumber,
  getName,
  getStatus,
  status,
  fullName,
  timeFrom,
  timeUntil,
  onSelect,
}: {
  info: EventContentArg;
  group: T[];
  getId: (item: T) => number;
  getNumber: (item: T) => string;
  getName: (item: T) => string;
  getStatus: (item: T) => string;
  status: string;
  fullName: string;
  timeFrom: string;
  timeUntil: string;
  onSelect: (id: number) => void;
}) {
  const color = statusColors[status] ?? statusColors.pending;
  const isMonthView = info.view.type === "dayGridMonth";

  if (isMonthView) {
    if (group.length > 1) {
      return (
        <div className="space-y-0.5">
          {group.map((item) => {
            const itemColor = statusColors[getStatus(item)] ?? statusColors.pending;

            return (
              <button
                key={getId(item)}
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect(getId(item));
                }}
                className={`flex w-full items-center gap-1.5 overflow-hidden rounded px-1.5 py-0.5 text-left ${itemColor.bg} ${itemColor.text}`}
              >
                <span className={`size-1.5 shrink-0 rounded-full ${itemColor.dot}`} />
                <span className="truncate text-[11px] font-semibold">{getNumber(item)}</span>
              </button>
            );
          })}
        </div>
      );
    }

    return (
      <div className={`flex w-full items-center gap-1.5 overflow-hidden rounded px-1.5 py-0.5 ${color.bg} ${color.text}`}>
        <span className={`size-1.5 shrink-0 rounded-full ${color.dot}`} />
        <span className="truncate text-[11px] font-semibold">{info.event.title}</span>
      </div>
    );
  }

  if (group.length > 1) {
    return (
      <div
        className="grid h-full w-full min-w-0 gap-1 overflow-hidden"
        style={{ gridTemplateColumns: `repeat(${group.length}, minmax(0, 1fr))` }}
      >
        {group.map((item) => {
          const itemColor = statusColors[getStatus(item)] ?? statusColors.pending;

          return (
            <button
              key={getId(item)}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onSelect(getId(item));
              }}
              className={`min-w-0 overflow-hidden rounded-md border-l-4 px-1.5 py-1 text-left ${itemColor.bg} ${itemColor.border} ${itemColor.text}`}
            >
              <p className="truncate text-[11px] font-bold leading-tight">{getNumber(item)}</p>
              <p className="truncate text-[10px] leading-tight opacity-80">{getName(item)}</p>
              <p className="truncate text-[10px] leading-tight opacity-70">
                {formatAdminTime(timeFrom)} - {formatAdminTime(timeUntil)}
              </p>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className={`flex h-full w-full flex-col overflow-hidden rounded-md border-l-4 px-1.5 py-1 ${color.bg} ${color.border} ${color.text}`}>
      <p className="truncate text-[11px] font-bold leading-tight">{info.event.title}</p>
      <p className="truncate text-[10px] leading-tight opacity-80">{fullName}</p>
      <p className="text-[10px] leading-tight opacity-70">
        {formatAdminTime(timeFrom)} - {formatAdminTime(timeUntil)}
      </p>
    </div>
  );
}

function WorkerEventBlock({ info, colorByStatus }: { info: EventContentArg; colorByStatus: boolean }) {
  const props = info.event.extendedProps as {
    full_name: string;
    worker_name: string;
    record_type_label: string;
    time_from: string;
    time_until: string;
    workerColor: WorkerColor;
    status: string;
  };
  const color = colorByStatus ? (statusColors[props.status] ?? statusColors.pending) : props.workerColor;

  return (
    <div className={`flex h-full w-full flex-col overflow-hidden rounded-md border-l-4 px-1.5 py-1 ${color.bg} ${color.border} ${color.text}`}>
      <p className="truncate text-[11px] font-bold leading-tight">{info.event.title}</p>
      <p className="truncate text-[10px] font-semibold leading-tight opacity-90">{props.worker_name}</p>
      <p className="truncate text-[10px] leading-tight opacity-70">{props.record_type_label} · {props.full_name}</p>
      <p className="text-[10px] leading-tight opacity-60">
        {formatAdminTime(props.time_from)} - {formatAdminTime(props.time_until)}
      </p>
    </div>
  );
}

function uniqueWorkers(items: SlotItem[]) {
  const workers = new Map<number, WorkerLike>();
  items.forEach((item) => item.workers.forEach((worker) => workers.set(worker.id, worker)));
  return Array.from(workers.values());
}

function buildWorkerColorMap(items: SlotItem[]) {
  const workers = uniqueWorkers(items);
  return new Map(workers.map((worker, index) => [worker.id, workerPalette[index % workerPalette.length]]));
}

function overlappingAppointmentGroups(appointments: AdminAppointment[]) {
  return overlappingGroups(appointments, {
    date: (appointment) => appointment.appointment_date,
    start: (appointment) => appointment.appointment_time_from,
    end: (appointment) => appointment.appointment_time_until,
  });
}

function overlappingWorkJobGroups(workJobs: AdminWorkJob[]) {
  return overlappingGroups(workJobs, {
    date: (workJob) => workJob.scheduled_date,
    start: (workJob) => workJob.scheduled_time_from,
    end: (workJob) => workJob.scheduled_time_until,
  });
}

function overlappingGroups<T>(
  records: T[],
  accessors: {
    date: (record: T) => string | null | undefined;
    start: (record: T) => string | null | undefined;
    end: (record: T) => string | null | undefined;
  },
) {
  const byDate = new Map<string, T[]>();

  records.forEach((record) => {
    const date = String(accessors.date(record));
    byDate.set(date, [...(byDate.get(date) ?? []), record]);
  });

  return Array.from(byDate.values()).flatMap((items) => {
    const sorted = [...items].sort((a, b) => minutes(accessors.start(a)) - minutes(accessors.start(b)));
    const groups: T[][] = [];

    sorted.forEach((record) => {
      const start = minutes(accessors.start(record));
      const current = groups.at(-1);

      if (!current) {
        groups.push([record]);
        return;
      }

      const currentEnd = Math.max(...current.map((item) => minutes(accessors.end(item))));

      if (start < currentEnd) {
        current.push(record);
        return;
      }

      groups.push([record]);
    });

    return groups;
  });
}

function minutes(value?: string | null) {
  const [hour = "0", minute = "0"] = String(value ?? "00:00").split(":");
  return Number(hour) * 60 + Number(minute);
}

function minTime(values: Array<string | null | undefined>) {
  return values.reduce((min, value) => minutes(value) < minutes(min) ? value : min, values[0]) ?? "00:00";
}

function maxTime(values: Array<string | null | undefined>) {
  return values.reduce((max, value) => minutes(value) > minutes(max) ? value : max, values[0]) ?? "00:00";
}

function calendarSlotRange(items: SlotItem[]) {
  if (!items.length) {
    return { min: "08:00:00", max: "18:00:00" };
  }

  const starts = items.map((item) => minutes(item.time_from));
  const ends = items.map((item) => minutes(item.time_until));
  const minHour = Math.max(0, Math.floor(Math.min(...starts) / 60) - 1);
  const maxHour = Math.min(24, Math.ceil(Math.max(...ends) / 60) + 1);

  return {
    min: slotTime(minHour),
    max: slotTime(Math.max(maxHour, minHour + 2)),
  };
}

function slotTime(hour: number) {
  return `${String(hour).padStart(2, "0")}:00:00`;
}

function maxConcurrentWorkerEvents(items: SlotItem[]) {
  const grouped = new Map<string, number>();

  items.forEach((item) => {
    const key = [item.date, item.time_from, item.time_until].join("|");
    grouped.set(key, (grouped.get(key) ?? 0) + item.workers.length);
  });

  return Math.max(1, ...grouped.values());
}

function approvedQuoteTotal(items: Array<{ status: string | null; total_amount: number }> | undefined) {
  return items?.filter((item) => item.status === "approved").reduce((sum, item) => sum + Number(item.total_amount || 0), 0) ?? 0;
}

function labelize(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
