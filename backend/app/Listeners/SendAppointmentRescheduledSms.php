<?php

namespace App\Listeners;

use App\Events\AppointmentRescheduled;
use App\Jobs\SendSmsJob;
use App\Services\SmsScheduleFormatter;

class SendAppointmentRescheduledSms
{
    public function handle(AppointmentRescheduled $event): void
    {
        $appointment = $event->appointment;

        if ($appointment->phone_number) {
            $schedule = SmsScheduleFormatter::format($appointment->appointment_date, $appointment->appointment_time_from, $appointment->appointment_time_until);
            $scheduleText = $schedule ? " to {$schedule}" : '';

            SendSmsJob::dispatch(
                $appointment->phone_number,
                "SOG: Appointment {$appointment->appointment_number} was rescheduled{$scheduleText}."
            );
        }
    }
}
