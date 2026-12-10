<?php

namespace App\Listeners;

use App\Events\AppointmentStatusChanged;
use App\Jobs\SendSmsJob;

class SendAppointmentStatusSms
{
    public function handle(AppointmentStatusChanged $event): void
    {
        if ($event->appointment->phone_number) {
            SendSmsJob::dispatch(
                $event->appointment->phone_number,
                "SOG: Appointment {$event->appointment->appointment_number} status: {$event->status->label()}."
            );
        }
    }
}
