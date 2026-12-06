<?php

namespace App\Http\Controllers\Appointments;

use App\Http\Controllers\Controller;
use App\Services\WorkerService;
use Carbon\Carbon;
use Illuminate\Http\Request;

class AppointmentAvailabilityController extends Controller
{
    public function forAssignedStaff(Request $request, \App\Models\Appointment $appointment, WorkerService $workers)
    {
        $data = $request->validate([
            'date' => ['required', 'date_format:Y-m-d', 'after_or_equal:today'],
            'month' => ['required', 'date_format:Y-m'],
            'duration_minutes' => ['required', 'integer', 'min:20', 'max:480'],
            'worker_ids' => ['required', 'array', 'min:1'],
            'worker_ids.*' => ['required', 'integer', 'distinct', 'exists:users,id'],
        ]);
        $slotsFor = fn (string $date, bool $first = false) => $workers->availableSlots(
            $date, (int) $data['duration_minutes'], $appointment->id, $first, $data['worker_ids'],
        );
        $month = Carbon::createFromFormat('!Y-m', $data['month'], 'Asia/Manila');
        $disabled = [];
        for ($day = $month->copy(); $day->month === $month->month; $day->addDay()) {
            if ($day->lt(now('Asia/Manila')->startOfDay()) || ! $slotsFor($day->toDateString(), true)) {
                $disabled[] = $day->toDateString();
            }
        }
        return response()->json(['slots' => $slotsFor($data['date']), 'disabled_dates' => $disabled]);
    }

    public function show(Request $request, WorkerService $workers)
    {
        $data = $request->validate([
            'date' => ['required', 'date_format:Y-m-d', 'after_or_equal:today'],
            'month' => ['nullable', 'date_format:Y-m'],
            'duration_minutes' => ['nullable', 'integer', 'min:20', 'max:480'],
            'exclude_appointment_id' => ['nullable', 'integer'],
        ]);
        $date = Carbon::createFromFormat('Y-m-d', $data['date'], 'Asia/Manila')->startOfDay();

        if ($request->filled('duration_minutes')) {
            $duration = (int) $data['duration_minutes'];
            if (! empty($data['month'])) {
                $month = Carbon::createFromFormat('!Y-m', $data['month'], 'Asia/Manila');
                $disabledDates = [];
                $today = Carbon::now('Asia/Manila')->startOfDay();
                for ($day = $month->copy(); $day->month === $month->month; $day->addDay()) {
                    if ($day->lt($today) || empty($workers->availableSlots($day->toDateString(), $duration, excludeAppointmentId: isset($data['exclude_appointment_id']) ? (int) $data['exclude_appointment_id'] : null, stopAfterFirst: true))) {
                        $disabledDates[] = $day->toDateString();
                    }
                }

                return response()->json([
                    'month' => $data['month'],
                    'duration_minutes' => $duration,
                    'disabled_dates' => $disabledDates,
                ]);
            }

            $slots = $workers->availableSlots(
                $date->toDateString(),
                $duration,
                isset($data['exclude_appointment_id']) ? (int) $data['exclude_appointment_id'] : null,
            );

            $nextDate = null;
            if (empty($slots)) {
                for ($days = 1; $days <= 90; $days++) {
                    $candidate = $date->copy()->addDays($days)->toDateString();
                    $candidateSlots = $workers->availableSlots($candidate, $duration, excludeAppointmentId: isset($data['exclude_appointment_id']) ? (int) $data['exclude_appointment_id'] : null, stopAfterFirst: true);
                    if (! empty($candidateSlots)) {
                        $nextDate = ['date' => $candidate, ...$candidateSlots[0]];
                        break;
                    }
                }
            }

            return response()->json([
                'date' => $date->toDateString(),
                'duration_minutes' => $duration,
                'slots' => $slots,
                'next_available' => $slots[0] ?? null,
                'next_available_date' => $nextDate,
            ]);
        }

        // Older clients without an exact duration use a one-hour visit.
        $periodsForDate = function (string $day) use ($workers, $data): array {
            $periods = ['morning' => false, 'afternoon' => false];
            foreach ($workers->availableSlots($day, 60, isset($data['exclude_appointment_id']) ? (int) $data['exclude_appointment_id'] : null) as $slot) {
                $periods[$slot['start_time'] < '12:00' ? 'morning' : 'afternoon'] = true;
            }
            return $periods;
        };
        $slots = $periodsForDate($date->toDateString());
        $next = null;
        if (! $slots['morning'] && ! $slots['afternoon']) {
            for ($i = 1; $i <= 90; $i++) {
                $candidate = $date->copy()->addDays($i)->toDateString();
                foreach ($periodsForDate($candidate) as $time => $available) {
                    if ($available) {
                        $next = ['date' => $candidate, 'time' => $time];
                        break 2;
                    }
                }
            }
        }
        return response()->json(['date' => $date->toDateString(), 'slots' => $slots, 'next_available' => $next]);
    }
}
