<?php

use App\Models\Appointment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

$validPayload = fn() => [
    'first_name'     => 'Juan',
    'last_name'      => 'dela Cruz',
    'phone_number'   => '+63 912 345 6789',
    'address'        => '123 Rizal Street, Bacoor, Cavite',
    'preferred_date' => now()->addDays(3)->format('Y-m-d'),
    'preferred_time' => 'morning',
    'service_type'   => 'repair',
    'consent'        => true,
];


it('creates appointment successfully', function () use ($validPayload) {
    $this->postJson('/api/v1/appointments', $validPayload())
        ->assertStatus(201)
        ->assertJsonStructure([
            'message',
            'data' => ['id', 'appointment_number', 'status'],
        ])
        ->assertJsonPath('data.status', 'pending');

    $this->assertDatabaseHas('appointments', [
        'first_name' => 'Juan',
        'last_name'  => 'dela Cruz',
        'status'     => 'pending',
    ]);
});

it('rate limits repeated public booking submissions for the same contact', function () use ($validPayload) {
    for ($i = 0; $i < 3; $i++) {
        $this->withServerVariables(['REMOTE_ADDR' => "10.0.0.{$i}"])
            ->postJson('/api/v1/appointments', [
                ...$validPayload(),
                'preferred_date' => now()->addDays($i + 3)->format('Y-m-d'),
                'email' => 'limited@example.com',
            ])->assertCreated();
    }

    $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.10'])
        ->postJson('/api/v1/appointments', [
            ...$validPayload(),
            'preferred_date' => now()->addDays(10)->format('Y-m-d'),
            'email' => 'limited@example.com',
        ])->assertStatus(429)
        ->assertJsonPath('message', 'Too many booking requests for this contact. Please try again later.');
});

it('rate limits repeated public booking submissions from the same ip', function () use ($validPayload) {
    for ($i = 0; $i < 3; $i++) {
        $this->withServerVariables(['REMOTE_ADDR' => '10.10.10.10'])
            ->postJson('/api/v1/appointments', [
                ...$validPayload(),
                'preferred_date' => now()->addDays($i + 3)->format('Y-m-d'),
                'email' => "limited-ip-{$i}@example.com",
                'phone_number' => '+63 917 000 000' . $i,
            ])->assertCreated();
    }

    $this->withServerVariables(['REMOTE_ADDR' => '10.10.10.10'])
        ->postJson('/api/v1/appointments', [
            ...$validPayload(),
            'preferred_date' => now()->addDays(20)->format('Y-m-d'),
            'email' => 'limited-ip-final@example.com',
            'phone_number' => '+63 917 000 0010',
        ])->assertStatus(429)
        ->assertJsonPath('message', 'Too many booking requests. Please try again later.');
});

it('creates and links a customer account for public bookings', function () use ($validPayload) {
    $response = $this->postJson('/api/v1/appointments', [
        ...$validPayload(),
        'email' => 'TEST@gmail.com',
    ])->assertStatus(201);

    $appointment = Appointment::query()->findOrFail($response->json('data.id'));

    expect($appointment->user_id)->not->toBeNull();
    $this->assertDatabaseHas('users', [
        'id' => $appointment->user_id,
        'email' => 'test@gmail.com',
        'phone_number' => '+639123456789',
        'role' => 'customer',
    ]);
});

it('reuses the same customer account when the email matches but phone changes', function () use ($validPayload) {
    $first = $this->postJson('/api/v1/appointments', [
        ...$validPayload(),
        'email' => 'test@gmail.com',
        'phone_number' => '+63 912 345 6789',
    ])->assertStatus(201);

    $firstUserId = Appointment::query()->findOrFail($first->json('data.id'))->user_id;

    $second = $this->postJson('/api/v1/appointments', [
        ...$validPayload(),
        'email' => 'TEST@gmail.com',
        'phone_number' => '+63 917 111 2222',
    ])->assertStatus(201);

    expect(Appointment::query()->findOrFail($second->json('data.id'))->user_id)->toBe($firstUserId);
    expect(User::query()->whereRaw('lower(email) = ?', ['test@gmail.com'])->count())->toBe(1);
});

it('blocks bookings when email and phone belong to different customers', function () use ($validPayload) {
    User::factory()->create([
        'role' => 'customer',
        'email' => 'test@gmail.com',
        'phone_number' => '+639111111111',
    ]);

    User::factory()->create([
        'role' => 'customer',
        'email' => 'other@gmail.com',
        'phone_number' => '+639222222222',
    ]);

    $this->postJson('/api/v1/appointments', [
        ...$validPayload(),
        'email' => 'test@gmail.com',
        'phone_number' => '+639222222222',
    ])->assertStatus(422)
        ->assertJsonValidationErrors(['contact'])
        ->assertJsonPath(
            'errors.contact.0',
            'This email and phone number belong to different customer accounts. Please verify the contact details.'
        );
});

it('appointment number follows expected format', function () use ($validPayload) {
    $response = $this->postJson('/api/v1/appointments', $validPayload());

    expect($response->json('data.appointment_number'))
        ->toMatch('/^APT-\d{6}-\d{8}$/');
});

it('stamps consent_given_at server side', function () use ($validPayload) {
    $this->postJson('/api/v1/appointments', $validPayload());

    expect(Appointment::first()->consent_given_at)->not->toBeNull();
});

// ── Business Logic ────────────────────────────────────────────────

it('cannot book appointment in the past', function () use ($validPayload) {
    $this->postJson('/api/v1/appointments', [
        ...$validPayload(),
        'preferred_date' => '2020-01-01',
    ])->assertStatus(422)
        ->assertJsonValidationErrors(['preferred_date']);
});

it('requires description when service type is other', function () use ($validPayload) {
    $this->postJson('/api/v1/appointments', [
        ...$validPayload(),
        'service_type'       => 'other',
        'service_type_other' => null,
    ])->assertStatus(422)
        ->assertJsonValidationErrors(['service_type_other']);
});

it('requires consent to be accepted', function () use ($validPayload) {
    $this->postJson('/api/v1/appointments', [
        ...$validPayload(),
        'consent' => false,
    ])->assertStatus(422)
        ->assertJsonValidationErrors(['consent']);
});

it('appointment time until must be after time from', function () use ($validPayload) {
    $this->postJson('/api/v1/appointments', [
        ...$validPayload(),
        'appointment_date'       => now()->addDays(3)->format('Y-m-d'),
        'appointment_time_from'  => '14:00',
        'appointment_time_until' => '10:00',
    ])->assertStatus(422)
        ->assertJsonValidationErrors(['appointment_time_until']);
});


it('still allows booking afternoon when morning is full', function () use($validPayload) {
    $slotDate = now()->addDays(7)->format('Y-m-d');

    Appointment::factory(5)->create([
        ...$validPayload(),
        'preferred_date' => $slotDate,
        'preferred_time' => 'morning',
    ]);

    $response = $this->postJson('/api/v1/appointments', [
        ...$validPayload(),
        'preferred_date' => $slotDate,
        'preferred_time' => 'afternoon',
    ]);

    $response->assertStatus(201);
});

// ── Failure Handling ──────────────────────────────────────────────

it('returns 422 when required fields are missing', function () {
    $this->postJson('/api/v1/appointments', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors([
            'first_name',
            'last_name',
            'phone_number',
            'address',
            'preferred_date',
            'preferred_time',
            'service_type',
            'consent',
        ]);
});

it('allows more than five morning bookings', function () use ($validPayload) {
    $slotDate = now()->addDays(7)->format('Y-m-d');

    // Existing requests do not impose a fixed booking count.
    Appointment::factory(5)->create([
        ...$validPayload(),
        'preferred_date' => $slotDate,
        'preferred_time' => 'morning',
    ]);

    // A sixth request is allowed.
    $response = $this->postJson('/api/v1/appointments', [
        ...$validPayload(),
        'preferred_date' => $slotDate,
        'preferred_time' => 'morning',
    ]);

    // Assert
    $response->assertCreated();
});


it('does not hide a period because it has five requests', function () use ($validPayload) {
    $date = now()->addDays(7)->format('Y-m-d');
    User::factory(2)->create(['role' => 'staff']);
    Appointment::factory(5)->create([...$validPayload(), 'preferred_date' => $date, 'preferred_time' => 'morning', 'status' => 'pending']);
    Appointment::factory(5)->create([...$validPayload(), 'preferred_date' => $date, 'preferred_time' => 'afternoon', 'status' => 'cancelled']);
    $this->getJson("/api/v1/appointments/availability?date={$date}")
        ->assertOk()->assertJsonPath('slots.morning', true)->assertJsonPath('slots.afternoon', true);
});

it('offers the following day when both workers are busy all day', function () {
    $date = now()->addDays(7)->toDateString();
    $workers = User::factory(2)->create(['role' => 'staff']);
    $appointment = Appointment::factory()->create([
        'appointment_date' => $date, 'appointment_time_from' => '08:00',
        'appointment_time_until' => '17:00', 'status' => 'pending',
    ]);
    $appointment->workers()->sync($workers->modelKeys());
    $this->getJson("/api/v1/appointments/availability?date={$date}")
        ->assertOk()->assertJsonPath('slots.morning', false)->assertJsonPath('slots.afternoon', false)
        ->assertJsonPath('next_available.date', now()->addDays(8)->toDateString());
});

it('automatically assigns two available workers to a scheduled appointment', function () use ($validPayload) {
    \Illuminate\Support\Facades\Mail::fake();
    User::factory(3)->create(['role' => 'staff']);
    $date = now()->addDays(3)->toDateString();

    $response = $this->postJson('/api/v1/appointments', [
        ...$validPayload(),
        'email' => 'scheduled@example.com',
        'appointment_date' => $date,
        'appointment_time_from' => '09:00',
        'appointment_time_until' => '10:00',
    ])->assertCreated()->assertJsonCount(2, 'data.workers');

    expect(Appointment::findOrFail($response->json('data.id'))->workers)->toHaveCount(2);
});

it('rejects automatic scheduling with fewer than two available workers', function () use ($validPayload) {
    \Illuminate\Support\Facades\Mail::fake();
    User::factory()->create(['role' => 'staff']);
    $date = now()->addDays(3)->toDateString();

    $this->postJson('/api/v1/appointments', [
        ...$validPayload(),
        'email' => 'scheduled@example.com',
        'appointment_date' => $date,
        'appointment_time_from' => '09:00',
        'appointment_time_until' => '10:00',
    ])->assertUnprocessable();

    expect(Appointment::count())->toBe(0);
    expect(app(\App\Services\WorkerService::class)->availableSlots($date, 60))->toBeEmpty();
});

it('books a short visit after five afternoon appointments when workers are free', function () use ($validPayload) {
    \Illuminate\Support\Facades\Mail::fake();
    $date = now()->addDays(7)->toDateString();
    $workers = User::factory(2)->create(['role' => 'staff']);
    $appointments = Appointment::factory(5)->create([
        'preferred_date' => $date, 'preferred_time' => 'afternoon',
        'appointment_date' => $date, 'appointment_time_from' => '13:00',
        'appointment_time_until' => '14:00', 'status' => 'pending',
    ]);
    foreach ($appointments as $appointment) {
        $appointment->workers()->sync($workers->modelKeys());
    }
    $this->postJson('/api/v1/appointments', [
        ...$validPayload(),
        'preferred_date' => $date, 'preferred_time' => 'afternoon',
        'appointment_date' => $date, 'appointment_time_from' => '16:30',
        'appointment_time_until' => '16:55', 'travel_duration_minutes' => 25,
    ])->assertCreated()->assertJsonCount(2, 'data.workers')
        ->assertJsonPath('data.appointment_time_until', '16:55');
});
