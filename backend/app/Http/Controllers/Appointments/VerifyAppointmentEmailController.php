<?php

namespace App\Http\Controllers\Appointments;

use App\Enums\AppointmentStatus;
use App\Events\AppointmentConfirmed;
use App\Http\Controllers\Controller;
use App\Models\Appointment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class VerifyAppointmentEmailController extends Controller
{
    public function __invoke(Request $request, Appointment $appointment): JsonResponse
    {
        $confirmed = DB::transaction(function () use ($request, $appointment): bool {
            $appointment = Appointment::query()->lockForUpdate()->findOrFail($appointment->id);
            $expectedHash = hash('sha256', strtolower(trim((string) $appointment->email)));

            abort_unless(
                $appointment->email && hash_equals($expectedHash, (string) $request->query('email_hash')),
                403,
                'This verification link is no longer valid.'
            );

            if ($appointment->status === AppointmentStatus::Confirmed) {
                return false;
            }

            abort_unless(
                $appointment->status === AppointmentStatus::Pending,
                409,
                'This appointment can no longer be confirmed.'
            );

            abort_unless(
                $appointment->appointment_date
                && $appointment->appointment_time_from
                && $appointment->appointment_time_until
                && $appointment->workers()->exists(),
                409,
                'This appointment needs a scheduled time and assigned worker before it can be confirmed.'
            );

            $customer = $appointment->customer;
            if ($customer && strcasecmp((string) $customer->email, (string) $appointment->email) === 0 && ! $customer->email_verified_at) {
                $customer->forceFill(['email_verified_at' => now()])->save();
            }

            $appointment->update(['status' => AppointmentStatus::Confirmed]);
            if ($customer) {
                $appointment->remarks()->create([
                    'user_id' => $customer->id,
                    'action' => AppointmentStatus::Confirmed->value,
                    'message' => 'Appointment confirmed after email verification.',
                ]);
            }

            return true;
        });

        if ($confirmed) {
            AppointmentConfirmed::dispatch($appointment->fresh());
        }

        return response()->json([
            'message' => 'Your email is verified and your appointment is confirmed.',
            'appointment_number' => $appointment->appointment_number,
        ]);
    }
}
