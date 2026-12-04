"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
  dateError,
  timeError,
  addressLat,
  addressLng,
  className = "grid gap-4 sm:grid-cols-2",
  onPreferredDateChange,
  onPreferredTimeChange,
  onExactScheduleChange,
}: BookingScheduleFieldsProps) {
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [selectedStart, setSelectedStart] = useState("");
  const scheduleCallback = useRef(onExactScheduleChange);
  const [availability, setAvailability] = useState<{ date: string; slots: AvailabilitySlot[]; next_available: AvailabilitySlot | null } | null>(null);
  const [availabilityError, setAvailabilityError] = useState(false);

  useEffect(() => { scheduleCallback.current = onExactScheduleChange; }, [onExactScheduleChange]);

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
    api<{ date: string; slots: AvailabilitySlot[]; next_available: AvailabilitySlot | null }>(`/api/v1/appointments/availability?date=${encodeURIComponent(preferredDate)}&duration_minutes=${durationMinutes}`, { skipAuth: true })
      .then((result) => { if (active) setAvailability(result); })
      .catch(() => { if (active) setAvailabilityError(true); });
    return () => { active = false; };
  }, [preferredDate, durationMinutes]);

  const availableTimeOptions = useMemo(() => {
    if (availability?.date !== preferredDate) return [];
    return availability.slots.map((slot) => ({
      label: `${slot.start_time} - ${slot.end_time}`,
      value: slot.start_time,
    }));
  }, [preferredDate, availability]);

  return (
    <div className={className}>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="preferred_date">Preferred Date</Label>
        <DateField
          id="preferred_date"
          min={minimumBookingDate()}
          value={preferredDate}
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
        error={timeError}
        onValueChange={(value) => {
          const slot = availability?.slots.find((item) => item.start_time === value);
          if (!slot) return;
          setSelectedStart(slot.start_time);
          onPreferredTimeChange(Number(value.slice(0, 2)) < 12 ? "morning" : "afternoon");
          onExactScheduleChange?.(preferredDate, slot.start_time, durationMinutes);
        }}
      />
      {availability && availableTimeOptions.length === 0 && <p className="text-xs text-amber-700">No available times on this date. Please choose another date.</p>}
      {availabilityError && <p className="text-xs text-amber-700">Availability could not be loaded. The slot will be checked when you submit.</p>}
      </div>
    </div>
  );
}
