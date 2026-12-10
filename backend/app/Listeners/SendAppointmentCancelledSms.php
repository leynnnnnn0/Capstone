<?php

namespace App\Listeners;

use App\Events\AppointmentCancelled;
use App\Jobs\SendSmsJob;

class SendAppointmentCancelledSms
{
    public function handle(AppointmentCancelled $event): void
    {
        if ($event->appointment->phone_number) {
            SendSmsJob::dispatch(
                $event->appointment->phone_number,
                "SOG: Appointment {$event->appointment->appointment_number} has been cancelled."
            );
        }
    }
}
