<?php

namespace App\Services;

use App\Enums\AppointmentStatus;
use App\Exceptions\SlotFullException;
use App\Models\Appointment;
use Illuminate\Support\Facades\DB;

class AppointmentAvailability
{
    public const CAPACITY = 5;

    public function count(string $date, string $time, ?int $excludeId = null): int
    {
        return Appointment::query()
            ->whereIn('status', [AppointmentStatus::Pending->value, AppointmentStatus::Confirmed->value, AppointmentStatus::Rescheduled->value, AppointmentStatus::OnTheWay->value, AppointmentStatus::InProgress->value, AppointmentStatus::Reopened->value])
            ->when($excludeId, fn ($query) => $query->where('id', '!=', $excludeId))
            ->where(function ($query) use ($date, $time) {
                $query->where(function ($q) use ($date, $time) {
                    $q->whereNull('appointment_date')->whereDate('preferred_date', $date)->where('preferred_time', $time);
                })->orWhere(function ($q) use ($date, $time) {
                    $q->whereDate('appointment_date', $date)
                        ->where(function ($q) use ($time) {
                            $q->where(function ($q) use ($time) {
                                $q->whereNotNull('appointment_time_from')
                                    ->whereTime('appointment_time_from', $time === 'morning' ? '<' : '>=', '12:00:00');
                            })->orWhere(function ($q) use ($time) {
                                $q->whereNull('appointment_time_from')->where('preferred_time', $time);
                            });
                        });
                });
            })->count();
    }

    // Call inside the same transaction as the appointment write.
    public function lockAndEnsure(string $date, string $time, ?int $excludeId = null): void
    {
        DB::table('appointment_slot_locks')->insertOrIgnore(['slot_date' => $date, 'slot_time' => $time]);
        DB::table('appointment_slot_locks')->where('slot_date', $date)->where('slot_time', $time)->lockForUpdate()->first();
        if ($this->count($date, $time, $excludeId) >= self::CAPACITY) {
            throw new SlotFullException("The {$time} slot on {$date} is fully booked.");
        }
    }
}
