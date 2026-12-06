"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatTime } from "@/lib/format-time";
import { format } from "date-fns";
import { api } from "@/lib/api";

import FormSelect from "@/components/form/FormSelect";
import { DateField } from "@/components/ui/date-field";
import { Label } from "@/components/ui/label";
import {
  minimumBookingDate,
} from "@/features/booking/booking-utils";
import type { PreferredTime } from "@/features/booking/types";

type BookingScheduleFieldsProps = {
  preferredDate: string;
  initialDurationMinutes?: number;
  excludeAppointmentId?: number;
  preferredTime: PreferredTime;
  dateError?: string;
  timeError?: string;
  className?: string;
  currentSlot?: { date: string; time: PreferredTime };
  addressLat?: string;
  addressLng?: string;
  onPreferredDateChange: (date: string, preferredTime: PreferredTime) => void;
  onPreferredTimeChange: (preferredTime: PreferredTime) => void;
  onExactScheduleChange?: (date: string, start: string, durationMinutes: number) => void;
};

type AvailabilitySlot = { start_time: string; end_time: string; available_workers: number };

const SOG_ORIGIN = "SOG Glass and Aluminum, Prinza St, General Trias, Cavite";

export default function BookingScheduleFields({
  preferredDate,
  initialDurationMinutes = 60,
  excludeAppointmentId,
  dateError,
  timeError,
  addressLat,
  addressLng,
  className = "grid gap-4 sm:grid-cols-2",
  onPreferredDateChange,
  onPreferredTimeChange,
  onExactScheduleChange,
}: BookingScheduleFieldsProps) {
  const exclusionQuery = excludeAppointmentId ? `&exclude_appointment_id=${excludeAppointmentId}` : "";
  const [durationMinutes, setDurationMinutes] = useState(initialDurationMinutes);
  const [currentTime, setCurrentTime] = useState(0);
  const [selectedStart, setSelectedStart] = useState("");
  const scheduleCallback = useRef(onExactScheduleChange);
  const dateCallback = useRef(onPreferredDateChange);
  const [calendarMonth, setCalendarMonth] = useState(preferredDate.slice(0, 7));
  const [calendarAvailability, setCalendarAvailability] = useState<{ month: string; duration_minutes: number; disabled_dates: string[] } | null>(null);
  const [calendarRefresh, setCalendarRefresh] = useState(0);
  const [availability, setAvailability] = useState<{ date: string; duration_minutes: number; slots: AvailabilitySlot[]; next_available: AvailabilitySlot | null; next_available_date?: AvailabilitySlot & { date: string } | null } | null>(null);
  const [availabilityError, setAvailabilityError] = useState(false);
  const [availabilityRefresh, setAvailabilityRefresh] = useState(0);

  useEffect(() => {
    const updateTime = () => {
      const now = Date.now();
      setCurrentTime(now);
      if (selectedStart && new Date(`${preferredDate}T${selectedStart}:00+08:00`).getTime() <= now) {
        setSelectedStart("");
        scheduleCallback.current?.(preferredDate, "", durationMinutes);
      }
    };
    const initialUpdate = window.setTimeout(updateTime, 0);
    const timer = window.setInterval(updateTime, 1000);
    return () => {
      window.clearTimeout(initialUpdate);
      window.clearInterval(timer);
    };
  }, [selectedStart, preferredDate, durationMinutes]);

  useEffect(() => { scheduleCallback.current = onExactScheduleChange; }, [onExactScheduleChange]);
  useEffect(() => { dateCallback.current = onPreferredDateChange; }, [onPreferredDateChange]);

  useEffect(() => {
    if (!calendarMonth) return;
    let active = true;
    api<{ month: string; duration_minutes: number; disabled_dates: string[] }>(`/api/v1/appointments/availability?date=${minimumBookingDate()}&month=${calendarMonth}&duration_minutes=${durationMinutes}${exclusionQuery}`, { skipAuth: true, cache: "no-store" })
      .then((result) => { if (active) setCalendarAvailability(result); })
      .catch(() => { if (active) setAvailabilityError(true); });
    return () => { active = false; };
  }, [calendarMonth, durationMinutes, calendarRefresh, exclusionQuery]);

  useEffect(() => {
    if (!addressLat || !addressLng || typeof window === "undefined") return;
    let active = true;
    let attempts = 0;
    const timer = window.setInterval(() => {
      const googleMaps = (window as Window & { google?: { maps?: { DirectionsService: new () => { route: (request: unknown) => Promise<{ routes?: Array<{ legs?: Array<{ duration?: { value?: number } }> }> }> } }; } }).google?.maps;
      if (!googleMaps || attempts++ > 80) return;

      window.clearInterval(timer);
      new googleMaps.DirectionsService().route({
        origin: SOG_ORIGIN,
        destination: { lat: Number(addressLat), lng: Number(addressLng) },
        travelMode: "DRIVING",
      }).then((result) => {
        const seconds = result.routes?.[0]?.legs?.[0]?.duration?.value;
        if (active && seconds) {
          const minutes = Math.max(20, Math.ceil(seconds / 60) * 2 + 20);
          setDurationMinutes(minutes);
          setSelectedStart("");
          scheduleCallback.current?.(preferredDate, "", minutes);
        }
      }).catch(() => undefined);
    }, 100);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [addressLat, addressLng, preferredDate]);

  useEffect(() => {
    if (!preferredDate || preferredDate < minimumBookingDate()) return;
    let active = true;
    let latestRequest = 0;
    const refresh = () => {
      const request = ++latestRequest;
      api<{ date: string; duration_minutes: number; slots: AvailabilitySlot[]; next_available: AvailabilitySlot | null; next_available_date?: AvailabilitySlot & { date: string } | null }>(`/api/v1/appointments/availability?date=${encodeURIComponent(preferredDate)}&duration_minutes=${durationMinutes}${exclusionQuery}`, { skipAuth: true, cache: "no-store" })
        .then((result) => {
          if (!active || request !== latestRequest) return;
          setAvailability(result);
          setAvailabilityError(false);
          if (result.slots.length === 0) {
            const next = result.next_available_date;
            setSelectedStart("");
            scheduleCallback.current?.(next?.date ?? "", "", durationMinutes);
            dateCallback.current?.(next?.date ?? "", next && Number(next.start_time.slice(0, 2)) < 12 ? "morning" : "afternoon");
            if (next) setCalendarMonth(next.date.slice(0, 7));
            setCalendarRefresh((value) => value + 1);
            return;
          }
          if (selectedStart && !result.slots.some((slot) => slot.start_time === selectedStart)) {
            setSelectedStart("");
            scheduleCallback.current?.(preferredDate, "", durationMinutes);
          }
        })
        .catch(() => {
          if (!active || request !== latestRequest) return;
          setAvailability(null);
          setAvailabilityError(true);
        });
    };
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
    };
  }, [preferredDate, durationMinutes, selectedStart, availabilityRefresh, exclusionQuery]);

  const availableTimeOptions = useMemo(() => {
    if (availability?.date !== preferredDate || availability.duration_minutes !== durationMinutes) return [];
    return availability.slots.filter((slot) => (
      new Date(`${preferredDate}T${slot.start_time}:00+08:00`).getTime() > currentTime
    )).map((slot) => ({
      label: `${formatTime(slot.start_time)} – ${formatTime(slot.end_time)}`,
      value: slot.start_time,
    }));
  }, [preferredDate, durationMinutes, availability, currentTime]);

  return (
    <div className={className}>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="preferred_date">Preferred Date</Label>
        <DateField
          id="preferred_date"
          min={minimumBookingDate()}
          value={preferredDate}
          disabledDates={calendarAvailability?.disabled_dates ?? []}
          datesLoading={!calendarAvailability || calendarAvailability.month !== calendarMonth || calendarAvailability.duration_minutes !== durationMinutes}
          onMonthChange={(month) => setCalendarMonth(format(month, "yyyy-MM"))}
          onOpenChange={(open) => {
            if (open) {
              setCalendarMonth(preferredDate.slice(0, 7) || minimumBookingDate().slice(0, 7));
              setCalendarRefresh((value) => value + 1);
            }
          }}
          onChange={(nextDate) => {
            setSelectedStart("");
            onExactScheduleChange?.(nextDate, "", durationMinutes);
            onPreferredDateChange(
              nextDate,
              "afternoon",
            );
          }}
        />
        {dateError && <span className="text-xs text-red-500">{dateError}</span>}
      </div>

      <div className="space-y-1.5">
        <FormSelect
        id="preferred_time"
        label="Preferred Time"
        value={availableTimeOptions.some((option) => option.value === selectedStart) ? selectedStart : ""}
        options={availableTimeOptions}
        placeholder="Select time"
        onOpenChange={(open) => { if (open) setAvailabilityRefresh((value) => value + 1); }}
        error={timeError}
        onValueChange={(value) => {
          if (!availableTimeOptions.some((option) => option.value === value)) return;
          const slot = availability?.slots.find((item) => item.start_time === value);
          if (!slot) return;
          setSelectedStart(slot.start_time);
          onPreferredTimeChange(Number(value.slice(0, 2)) < 12 ? "morning" : "afternoon");
          onExactScheduleChange?.(preferredDate, slot.start_time, durationMinutes);
        }}
      />
      {availabilityError && <p className="text-xs text-amber-700">Availability could not be loaded. The slot will be checked when you submit.</p>}
      </div>
    </div>
  );
}
