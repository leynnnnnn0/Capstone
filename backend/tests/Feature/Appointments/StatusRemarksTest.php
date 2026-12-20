<?php

use App\Enums\AppointmentStatus;
use App\Events\AppointmentStatusChanged;
use App\Models\Appointment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;

uses(RefreshDatabase::class);

beforeEach(function () {
    Event::fake([AppointmentStatusChanged::class]);
    $this->worker = User::factory()->create(['role' => 'staff']);
});

it('uses assigned staff remarks in the activity log and status event', function ($from, $endpoint) {
    $appointment = Appointment::factory()->create(['status' => $from]);
    $appointment->workers()->attach($this->worker);
    $message = 'Worker update: customer has been contacted.';

    $this->actingAs($this->worker)
        ->patchJson("/api/v1/appointments/{$appointment->id}/{$endpoint}", ['remarks' => $message])
        ->assertOk();

    expect($appointment->remarks()->sole()->message)->toBe($message)
        ->and($appointment->remarks()->sole()->user_id)->toBe($this->worker->id);
    Event::assertDispatched(AppointmentStatusChanged::class, fn ($event) => $event->message === $message);
})->with([
    [AppointmentStatus::Confirmed, 'on-the-way'],
    [AppointmentStatus::OnTheWay, 'in-progress'],
    [AppointmentStatus::InProgress, 'complete'],
]);

it('keeps the default message when remarks are blank', function ($from, $endpoint, $default) {
    $appointment = Appointment::factory()->create(['status' => $from]);
    $appointment->workers()->attach($this->worker);
    $this->actingAs($this->worker)
        ->patchJson("/api/v1/appointments/{$appointment->id}/{$endpoint}", ['remarks' => '   '])
        ->assertOk();
    expect($appointment->remarks()->sole()->message)->toBe($default);
})->with([
    [AppointmentStatus::Confirmed, 'on-the-way', 'Staff member is on the way.'],
    [AppointmentStatus::OnTheWay, 'in-progress', 'Job is now in progress.'],
    [AppointmentStatus::InProgress, 'complete', 'Appointment completed.'],
]);

it('rejects invalid remarks before changing status', function ($from, $endpoint) {
    $appointment = Appointment::factory()->create(['status' => $from]);
    $appointment->workers()->attach($this->worker);
    $this->actingAs($this->worker)
        ->patchJson("/api/v1/appointments/{$appointment->id}/{$endpoint}", ['remarks' => str_repeat('a', 2001)])
        ->assertUnprocessable()->assertJsonValidationErrors('remarks');
    expect($appointment->fresh()->status)->toBe($from)
        ->and($appointment->remarks()->count())->toBe(0);
})->with([
    [AppointmentStatus::Confirmed, 'on-the-way'],
    [AppointmentStatus::OnTheWay, 'in-progress'],
    [AppointmentStatus::InProgress, 'complete'],
]);
