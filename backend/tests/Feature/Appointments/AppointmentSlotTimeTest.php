<?php

use App\Models\User;
use App\Services\WorkerService;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('offers only future appointment slots using Manila time', function (string $time, ?string $expected) {
    $this->travelTo(\Carbon\CarbonImmutable::parse("2026-12-05 {$time}", 'Asia/Manila'));
    User::factory(2)->create(['role' => 'staff']);

    $slots = app(WorkerService::class)->availableSlots('2026-12-05', 80);

    expect($slots[0]['start_time'] ?? null)->toBe($expected);
    foreach ($slots as $slot) {
        expect(\Carbon\CarbonImmutable::parse("2026-12-05 {$slot['start_time']}", 'Asia/Manila')->isFuture())->toBeTrue();
    }
    expect(app(WorkerService::class)->availableSlots('2026-12-06', 80)[0]['start_time'])->toBe('08:00');
})->with([
    ['10:20:00', '10:30'],
    ['10:41:00', '11:00'],
    ['10:30:00', '11:00'],
    ['07:59:59', '08:00'],
    ['15:30:00', null],
    ['23:30:00', null],
]);

it('rejects a booking that starts earlier than the current Manila time', function () {
    $this->travelTo(\Carbon\CarbonImmutable::parse('2026-12-05 10:41:00', 'Asia/Manila'));

    $this->postJson('/api/v1/appointments', [
        'first_name' => 'Juan',
        'last_name' => 'Dela Cruz',
        'email' => 'booking@example.com',
        'phone_number' => '+639123456789',
        'address' => '123 Rizal Street, Cavite',
        'preferred_date' => '2026-12-05',
        'preferred_time' => 'morning',
        'appointment_date' => '2026-12-05',
        'appointment_time_from' => '08:00',
        'travel_duration_minutes' => 80,
        'service_type' => 'inspection',
        'consent' => true,
    ])->assertUnprocessable()->assertJsonValidationErrors('appointment_time_from');
});

it('reserves workers for pending appointments and releases them after cancellation', function () {
    $this->travelTo(\Carbon\CarbonImmutable::parse('2026-12-05 07:00:00', 'Asia/Manila'));
    $workers = User::factory(3)->create(['role' => 'staff']);
    $appointment = \App\Models\Appointment::factory()->create([
        'status' => \App\Enums\AppointmentStatus::Pending,
        'appointment_date' => '2026-12-05',
        'appointment_time_from' => '09:00',
        'appointment_time_until' => '10:20',
    ]);
    $appointment->workers()->sync($workers->take(2)->modelKeys());
    $service = app(WorkerService::class);

    expect($service->getAvailable('2026-12-05', '09:30', '10:30')->modelKeys())
        ->toBe([$workers->last()->id]);
    $starts = array_column($service->availableSlots('2026-12-05', 60), 'start_time');
    expect($starts)->not->toContain('08:30', '09:00', '09:30', '10:00')
        ->toContain('08:00', '10:30');

    $appointment->update(['status' => \App\Enums\AppointmentStatus::Cancelled]);
    expect(array_column($service->availableSlots('2026-12-05', 60), 'start_time'))->toContain('09:00', '09:30', '10:00');
});

it('offers short visits after five afternoon bookings', function () {
    $this->travelTo(\Carbon\CarbonImmutable::parse('2026-12-05 16:00:00', 'Asia/Manila'));
    User::factory(2)->create(['role' => 'staff']);
    \App\Models\Appointment::factory(5)->create([
        'status' => \App\Enums\AppointmentStatus::Pending,
        'preferred_date' => '2026-12-05',
        'preferred_time' => 'afternoon',
        'appointment_date' => '2026-12-05',
        'appointment_time_from' => '13:00',
        'appointment_time_until' => '14:00',
    ]);

    $this->getJson('/api/v1/appointments/availability?date=2026-12-05&duration_minutes=24')
        ->assertOk()
        ->assertJsonPath('slots.0.start_time', '16:30')
        ->assertJsonPath('slots.0.end_time', '16:55')
        ->assertJsonPath('next_available_date', null);
});

it('marks fully booked dates as disabled in the calendar month', function () {
    $this->travelTo(\Carbon\CarbonImmutable::parse('2026-12-05 10:00:00', 'Asia/Manila'));
    $workers = User::factory(2)->create(['role' => 'staff']);
    $appointment = \App\Models\Appointment::factory()->create([
        'status' => \App\Enums\AppointmentStatus::Pending,
        'appointment_date' => '2026-12-05',
        'appointment_time_from' => '08:00',
        'appointment_time_until' => '17:00',
    ]);
    $appointment->workers()->sync($workers->modelKeys());

    $response = $this->getJson('/api/v1/appointments/availability?date=2026-12-05&month=2026-12&duration_minutes=60')
        ->assertOk()
        ->assertJsonPath('month', '2026-12');

    expect($response->json('disabled_dates'))->toContain('2026-12-05')->not->toContain('2026-12-06');
});

it('excludes workers assigned to overlapping active work jobs', function (string $status) {
    $this->travelTo(\Carbon\CarbonImmutable::parse('2026-12-05 07:00:00', 'Asia/Manila'));
    $workers = User::factory(3)->create(['role' => 'staff']);
    $job = \App\Models\WorkJob::factory()->create([
        'scheduled_date' => '2026-12-06',
        'scheduled_time_from' => '09:00',
        'scheduled_time_until' => '11:00',
        'status' => $status,
    ]);
    $job->workers()->sync($workers->take(2)->modelKeys());
    $service = app(WorkerService::class);

    expect($service->getAvailable('2026-12-06', '10:00', '11:00')->modelKeys())->toBe([$workers->last()->id]);
    expect(collect($service->availableSlots('2026-12-06', 60))->pluck('start_time')->all())
        ->not->toContain('09:00', '09:30', '10:00', '10:30');
    expect($service->getAvailable('2026-12-06', '11:00', '12:00')->count())->toBe(3);
    expect($service->getAvailable('2026-12-07', '09:00', '10:00')->count())->toBe(3);

    $job->update(['status' => \App\Enums\WorkJobStatus::Cancelled]);
    expect($service->getAvailable('2026-12-06', '10:00', '11:00')->count())->toBe(3);
})->with(['pending', 'confirmed', 'rescheduled', 'on_the_way', 'in_progress', 'reopened']);
