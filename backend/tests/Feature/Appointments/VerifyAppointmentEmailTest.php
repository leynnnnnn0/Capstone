<?php

use App\Enums\AppointmentStatus;
use App\Mail\AppointmentConfirmedMail;
use App\Mail\Appointments\AppointmentBookedMail;
use App\Models\Appointment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\URL;

uses(RefreshDatabase::class);

function appointmentVerificationUrl(Appointment $appointment, int $minutes = 60): string
{
    return URL::temporarySignedRoute('appointments.verify-email', now()->addMinutes($minutes), [
        'appointment' => $appointment->id,
        'email_hash' => hash('sha256', strtolower(trim($appointment->email))),
    ], false);
}

it('verifies the customer email, confirms the pending appointment, and sends one confirmation', function () {
    Mail::fake();
    $customer = User::factory()->unverified()->create(['role' => 'customer', 'email' => 'guest@example.com']);
    $appointment = Appointment::factory()->create([
        'user_id' => $customer->id,
        'email' => 'guest@example.com',
        'appointment_date' => now()->addDays(3)->toDateString(),
        'appointment_time_from' => '09:00',
        'appointment_time_until' => '10:00',
    ]);
    $worker = User::factory()->create(['role' => 'staff']);
    $appointment->workers()->attach($worker);

    $url = appointmentVerificationUrl($appointment);

    $this->postJson($url)->assertOk()->assertJsonPath('appointment_number', $appointment->appointment_number);
    expect($customer->fresh()->email_verified_at)->not->toBeNull();
    expect($appointment->fresh()->status)->toBe(AppointmentStatus::Confirmed);
    Mail::assertQueued(AppointmentConfirmedMail::class, 1);

    $this->postJson($url)->assertOk();
    Mail::assertQueued(AppointmentConfirmedMail::class, 1);
});

it('rejects expired links and links for a changed email', function () {
    Mail::fake();
    $appointment = Appointment::factory()->create(['email' => 'guest@example.com']);

    $this->postJson(appointmentVerificationUrl($appointment, -1))->assertForbidden();

    $url = appointmentVerificationUrl($appointment);
    $appointment->update(['email' => 'different@example.com']);
    $this->postJson($url)->assertForbidden();
    expect($appointment->fresh()->status)->toBe(AppointmentStatus::Pending);
});

it('keeps an unscheduled appointment pending', function () {
    $appointment = Appointment::factory()->create(['email' => 'guest@example.com']);

    $this->postJson(appointmentVerificationUrl($appointment))->assertStatus(409);
    expect($appointment->fresh()->status)->toBe(AppointmentStatus::Pending);
});

it('renders a verification button in the pending appointment email', function () {
    $appointment = Appointment::factory()->create(['email' => 'guest@example.com']);
    $mail = new AppointmentBookedMail($appointment, appointmentVerificationUrl($appointment));

    $html = $mail->render();
    expect($html)->toContain('Verify email &amp; confirm appointment')
        ->toContain('If you didn’t request this appointment')
        ->toContain('/verify-appointment?verification=');
});

it('confirms a scheduled booking for an authenticated verified customer and leaves an unverified booking pending', function () {
    Mail::fake();
    User::factory(2)->create(['role' => 'staff']);
    $verified = User::factory()->create(['role' => 'customer', 'email' => 'verified@example.com']);
    $unverified = User::factory()->unverified()->create(['role' => 'customer', 'email' => 'unverified@example.com']);
    $payload = [
        'first_name' => 'Juan',
        'last_name' => 'Dela Cruz',
        'phone_number' => '+639123456789',
        'address' => '123 Test Street',
        'preferred_time' => 'morning',
        'appointment_time_from' => '09:00',
        'travel_duration_minutes' => 60,
        'service_type' => 'inspection',
        'consent' => true,
    ];

    $verifiedDate = now()->addDays(3)->toDateString();
    $this->actingAs($verified)->postJson('/api/v1/customer/appointments', [
        ...$payload,
        'email' => $verified->email,
        'preferred_date' => $verifiedDate,
        'appointment_date' => $verifiedDate,
    ])->assertCreated()->assertJsonPath('data.status', 'confirmed');

    $unverifiedDate = now()->addDays(4)->toDateString();
    $this->actingAs($unverified)->postJson('/api/v1/customer/appointments', [
        ...$payload,
        'email' => $unverified->email,
        'preferred_date' => $unverifiedDate,
        'appointment_date' => $unverifiedDate,
    ])->assertCreated()->assertJsonPath('data.status', 'pending');

    Mail::assertQueued(AppointmentConfirmedMail::class, 1);
    Mail::assertQueued(AppointmentBookedMail::class, 1);
});

it('does not trust a confirmed status supplied by a public booking request', function () {
    Mail::fake();
    $worker = User::factory()->create(['role' => 'staff']);
    User::factory()->create(['role' => 'staff']);
    $date = now()->addDays(3)->toDateString();

    $this->postJson('/api/v1/appointments', [
        'first_name' => 'Juan',
        'last_name' => 'Dela Cruz',
        'email' => 'guest@example.com',
        'phone_number' => '+639123456789',
        'address' => '123 Test Street',
        'preferred_date' => $date,
        'preferred_time' => 'morning',
        'appointment_date' => $date,
        'appointment_time_from' => '09:00',
        'appointment_time_until' => '10:00',
        'status' => 'confirmed',
        'worker_ids' => [$worker->id],
        'service_type' => 'inspection',
        'consent' => true,
    ])->assertCreated()->assertJsonPath('data.status', 'pending');

    Mail::assertQueued(AppointmentBookedMail::class, 1);
    Mail::assertNotQueued(AppointmentConfirmedMail::class);
});
