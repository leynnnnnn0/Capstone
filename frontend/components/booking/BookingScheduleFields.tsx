"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";

import FormSelect from "@/components/form/FormSelect";
import { DateField } from "@/components/ui/date-field";
import { Label } from "@/components/ui/label";
import {
  getAvailableTimeOptions,
  minimumBookingDate,
  resolvePreferredTimeForDate,
} from "@/features/booking/booking-utils";
import type { PreferredTime } from "@/features/booking/types";

type BookingScheduleFieldsProps = {
  preferredDate: string;
  preferredTime: PreferredTime;
  dateError?: string;
  timeError?: string;
  className?: string;
  currentSlot?: { date: string; time: PreferredTime };
  onPreferredDateChange: (date: string, preferredTime: PreferredTime) => void;
  onPreferredTimeChange: (preferredTime: PreferredTime) => void;
};

export default function BookingScheduleFields({
  preferredDate,
  preferredTime,
  dateError,
  timeError,
  currentSlot,
  className = "grid gap-4 sm:grid-cols-2",
  onPreferredDateChange,
  onPreferredTimeChange,
}: BookingScheduleFieldsProps) {
  const [availability, setAvailability] = useState<{ date: string; slots: Record<PreferredTime, boolean>; next_available: { date: string; time: PreferredTime } | null } | null>(null);
  const [availabilityError, setAvailabilityError] = useState(false);
  useEffect(() => {
    if (!preferredDate || preferredDate < minimumBookingDate()) return;
    let active = true;
    setAvailability(null);
    setAvailabilityError(false);
    api<{ date: string; slots: Record<PreferredTime, boolean>; next_available: { date: string; time: PreferredTime } | null }>(`/api/v1/appointments/availability?date=${encodeURIComponent(preferredDate)}`, { skipAuth: true })
      .then((result) => { if (active) setAvailability(result); })
      .catch(() => { if (active) setAvailabilityError(true); });
    return () => { active = false; };
  }, [preferredDate]);

  const availableTimeOptions = useMemo(() => {
    const options = getAvailableTimeOptions(preferredDate);
    return availability?.date === preferredDate ? options.filter((option) => availability.slots[option.value] || (currentSlot?.date === preferredDate && currentSlot.time === option.value)) : options;
  }, [preferredDate, availability, currentSlot?.date, currentSlot?.time]);

  useEffect(() => {
    if (availability?.date === preferredDate && availableTimeOptions.length > 0 && !availableTimeOptions.some((option) => option.value === preferredTime)) {
      onPreferredTimeChange(availableTimeOptions[0].value);
    }
  }, [availability, availableTimeOptions, preferredDate, preferredTime, onPreferredTimeChange]);

  return (
    <div className={className}>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="preferred_date">Preferred Date</Label>
        <DateField
          id="preferred_date"
          min={minimumBookingDate()}
          value={preferredDate}
          onChange={(nextDate) => {
            onPreferredDateChange(
              nextDate,
              resolvePreferredTimeForDate(nextDate, preferredTime),
            );
          }}
        />
        {dateError && <span className="text-xs text-red-500">{dateError}</span>}
      </div>

      <div className="space-y-1.5">
      <FormSelect
        id="preferred_time"
        label="Preferred Time"
        value={availableTimeOptions.some((option) => option.value === preferredTime) ? preferredTime : "" as PreferredTime}
        options={availableTimeOptions}
        placeholder="Select time"
        error={timeError}
        onValueChange={onPreferredTimeChange}
      />
      {availability && availableTimeOptions.length === 0 && <p className="text-xs text-amber-700">No available times on this date. {availability.next_available && <button type="button" className="font-semibold underline" onClick={() => onPreferredDateChange(availability.next_available!.date, availability.next_available!.time)}>Choose next available date: {availability.next_available.date}</button>}</p>}
      {availabilityError && <p className="text-xs text-amber-700">Availability could not be loaded. The slot will be checked when you submit.</p>}
      </div>
    </div>
  );
}
