<?php

namespace App\Listeners;

use App\Events\AppointmentRescheduled;
use App\Jobs\SendSmsJob;
use Carbon\CarbonImmutable;

class SendAppointmentRescheduledSms
{
    public function handle(AppointmentRescheduled $event): void
    {
        $appointment = $event->appointment;

        if ($appointment->phone_number) {
            $date = CarbonImmutable::parse($appointment->appointment_date)->format('M j, Y');
            $from = CarbonImmutable::parse($appointment->appointment_time_from)->format('g:i A');
            $until = CarbonImmutable::parse($appointment->appointment_time_until)->format('g:i A');

            SendSmsJob::dispatch(
                $appointment->phone_number,
                "SOG: Appointment {$appointment->appointment_number} was rescheduled to {$date}, {$from} to {$until}."
            );
        }
    }
}
