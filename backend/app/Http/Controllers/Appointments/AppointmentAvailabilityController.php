<?php

namespace App\Http\Controllers\Appointments;

use App\Http\Controllers\Controller;
use App\Services\AppointmentAvailability;
use Carbon\Carbon;
use Illuminate\Http\Request;

class AppointmentAvailabilityController extends Controller
{
    public function show(Request $request, AppointmentAvailability $availability)
    {
        $data = $request->validate(['date' => ['required', 'date_format:Y-m-d', 'after_or_equal:today']]);
        $date = Carbon::createFromFormat('Y-m-d', $data['date'], 'Asia/Manila')->startOfDay();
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
