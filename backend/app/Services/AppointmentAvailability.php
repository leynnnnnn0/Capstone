<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class AppointmentAvailability
{
    // Serialize schedule changes for the date so overlapping slots share a lock.
    // Call inside the same transaction as the appointment write.
    public function lock(string $date): void
    {
        DB::table('appointment_slot_locks')->insertOrIgnore(['slot_date' => $date, 'slot_time' => 'day']);
        DB::table('appointment_slot_locks')->where('slot_date', $date)->where('slot_time', 'day')->lockForUpdate()->first();
    }
}
