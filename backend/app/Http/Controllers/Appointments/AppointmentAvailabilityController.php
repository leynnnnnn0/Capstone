<?php

namespace App\Http\Controllers\Appointments;

use App\Http\Controllers\Controller;
use App\Services\AppointmentAvailability;
use App\Services\WorkerService;
use Carbon\Carbon;
use Illuminate\Http\Request;

class AppointmentAvailabilityController extends Controller
{
    public function show(Request $request, AppointmentAvailability $availability, WorkerService $workers)
    {
        $data = $request->validate([
            'date' => ['required', 'date_format:Y-m-d', 'after_or_equal:today'],
            'duration_minutes' => ['nullable', 'integer', 'min:20', 'max:480'],
            'exclude_appointment_id' => ['nullable', 'integer'],
        ]);
        $date = Carbon::createFromFormat('Y-m-d', $data['date'], 'Asia/Manila')->startOfDay();

        if ($request->filled('duration_minutes')) {
            $duration = (int) $data['duration_minutes'];
            $slots = $workers->availableSlots(
                $date->toDateString(),
                $duration,
                isset($data['exclude_appointment_id']) ? (int) $data['exclude_appointment_id'] : null,
            );

            return response()->json([
                'date' => $date->toDateString(),
                'duration_minutes' => $duration,
                'slots' => $slots,
                'next_available' => $slots[0] ?? null,
            ]);
        }

        $slots = [];
        foreach (['morning', 'afternoon'] as $time) {
            $slots[$time] = $availability->count($date->toDateString(), $time) < AppointmentAvailability::CAPACITY;
        }
        $next = null;
        if (! $slots['morning'] && ! $slots['afternoon']) {
            for ($i = 1; $i <= 90; $i++) {
                $candidate = $date->copy()->addDays($i)->toDateString();
                foreach (['morning', 'afternoon'] as $time) {
                    if ($availability->count($candidate, $time) < AppointmentAvailability::CAPACITY) {
                        $next = ['date' => $candidate, 'time' => $time];
                        break 2;
                    }
                }
            }
        }
        return response()->json(['date' => $date->toDateString(), 'slots' => $slots, 'next_available' => $next]);
    }
}
