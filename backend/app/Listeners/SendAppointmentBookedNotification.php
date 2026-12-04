<?php

namespace App\Listeners;

use App\Events\AppointmentBooked;
use App\Mail\Appointments\AppointmentBookedMail;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\URL;

class SendAppointmentBookedNotification implements ShouldQueue
{
    /**
     * Handle the event.
     */
    public function handle(AppointmentBooked $event): void
    {
        $appointment = $event->appointment;

        if ($appointment->email) {
            $verificationUrl = URL::temporarySignedRoute('appointments.verify-email', now()->addHours(24), [
                'appointment' => $appointment->id,
                'email_hash' => hash('sha256', strtolower(trim($appointment->email))),
            ], false);
            Mail::to($appointment->email)
                ->queue(new AppointmentBookedMail($appointment, $verificationUrl));
        }
    }
}

