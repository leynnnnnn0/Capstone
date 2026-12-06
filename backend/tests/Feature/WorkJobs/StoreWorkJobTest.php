<?php

// tests/Feature/WorkJobs/StoreWorkJobTest.php

use App\Enums\AppointmentStatus;
use App\Enums\WorkJobStatus;
use App\Events\WorkJobChanged;
use App\Events\WorkJobCreated;
use App\Models\Appointment;
use App\Models\Quotation;
use App\Models\User;
use App\Models\WorkJob;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->admin = User::factory()->create(['role' => 'owner']);
    $this->workers = User::factory(2)->create(['role' => 'staff']);

    Event::fake([WorkJobCreated::class]);
});

$validPayload = fn () => [
    'first_name' => 'Juan',
    'last_name' => 'dela Cruz',
    'phone_number' => '+63 912 345 6789',
    'address' => '123 Rizal Street, Bacoor, Cavite',
    'service_type' => 'repair',
    'scheduled_date' => now()->addDays(3)->format('Y-m-d'),
    'scheduled_time_from' => '09:00',
    'scheduled_time_until' => '11:00',
    'worker_ids' => [],
];

// ── Happy Path ────────────────────────────────────────────────────

it('creates a work job successfully', function () use ($validPayload) {
    $payload = array_merge($validPayload(), [
        'worker_ids' => $this->workers->pluck('id')->toArray(),
    ]);

    $this->actingAs($this->admin)
        ->postJson('/api/v1/work-jobs', $payload)
        ->assertStatus(201)
        ->assertJsonStructure([
            'message',
            'data' => [
                'id',
                'work_job_number',
                'status',
                'status_label',
                'workers',
            ],
        ]);

    $workJob = WorkJob::first();

    expect(WorkJob::count())->toBe(1);
    expect($workJob->user_id)->not->toBeNull();
    expect($workJob->workers)->toHaveCount(2);
});

it('generates work job number automatically', function () use ($validPayload) {
    $response = $this->actingAs($this->admin)
        ->postJson('/api/v1/work-jobs', array_merge($validPayload(), [
            'worker_ids' => $this->workers->pluck('id')->toArray(),
        ]))
        ->assertStatus(201);

    expect($response->json('data.work_job_number'))
        ->toMatch('/^WJ-\d{6}-\d{8}$/');
});

it('creates work job with confirmed status by default', function () use ($validPayload) {
    $this->actingAs($this->admin)
        ->postJson('/api/v1/work-jobs', array_merge($validPayload(), [
            'worker_ids' => $this->workers->pluck('id')->toArray(),
        ]))
        ->assertStatus(201)
        ->assertJsonPath('data.status', WorkJobStatus::Confirmed->value);
});

it('dispatches a work job created notification event when a work job is created', function () use ($validPayload) {
    $response = $this->actingAs($this->admin)
        ->postJson('/api/v1/work-jobs', array_merge($validPayload(), [
            'worker_ids' => $this->workers->pluck('id')->toArray(),
        ]))
        ->assertStatus(201);

    Event::assertDispatched(WorkJobCreated::class, function (WorkJobCreated $event) use ($response) {
        return $event->workJob->id === $response->json('data.id');
    });
});

it('does not dispatch the work job created notification event for generic work job change events', function () {
    $workJob = WorkJob::factory()->create([
        'phone_number' => '+63 900 333 4444',
    ]);

    WorkJobChanged::dispatch($workJob, 'created', 'Work job created and scheduled.', $this->admin);

    Event::assertNotDispatched(WorkJobCreated::class);
});

it('creates work job from appointment', function () {
    $workers = User::factory(2)->create(['role' => 'staff']);
    $customer = User::factory()->create(['role' => 'customer']);
    $appointment = Appointment::factory()->create([
        'user_id' => $customer->id,
        'status' => AppointmentStatus::Confirmed,
        'appointment_date' => now()->addDays(3)->format('Y-m-d'),
        'appointment_time_from' => '09:00',
        'appointment_time_until' => '11:00',
    ]);
    $appointment->workers()->sync($workers->pluck('id'));

    $this->actingAs($this->admin)
        ->postJson("/api/v1/appointments/{$appointment->id}/work-job")
        ->assertStatus(201)
        ->assertJsonPath('data.appointment_id', $appointment->id);

    $workJob = WorkJob::first();
    expect($workJob->first_name)->toBe($appointment->first_name);
    expect($workJob->user_id)->toBe($customer->id);
    expect($workJob->workers)->toHaveCount(2);
    expect($appointment->remarks()->where('action', 'work_job_created')->exists())->toBeTrue();
});

it('dispatches a work job created notification event when creating a work job from an appointment', function () {
    $workers = User::factory(2)->create(['role' => 'staff']);
    $appointment = Appointment::factory()->create([
        'status' => AppointmentStatus::Confirmed,
        'phone_number' => '+63 900 111 2222',
        'appointment_date' => now()->addDays(3)->format('Y-m-d'),
        'appointment_time_from' => '09:00',
        'appointment_time_until' => '11:00',
    ]);
    $appointment->workers()->sync($workers->pluck('id'));

    $response = $this->actingAs($this->admin)
        ->postJson("/api/v1/appointments/{$appointment->id}/work-job")
        ->assertStatus(201);

    Event::assertDispatched(WorkJobCreated::class, function (WorkJobCreated $event) use ($response) {
        return $event->workJob->id === $response->json('data.id');
    });
});

it('creates work job from appointment with quotation', function () {
    $this->withoutExceptionHandling();
    $workers = User::factory(2)->create(['role' => 'staff']);
    $appointment = Appointment::factory()->create([
        'status' => AppointmentStatus::Confirmed,
        'appointment_date' => now()->addDays(3)->format('Y-m-d'),
        'appointment_time_from' => '09:00',
        'appointment_time_until' => '11:00',
    ]);
    $quotation = Quotation::factory()->create([
        'appointment_id' => $appointment->id,
    ]);
    $appointment->workers()->sync($workers->pluck('id'));

    $this->actingAs($this->admin)
        ->postJson("/api/v1/appointments/{$appointment->id}/work-job")
        ->assertStatus(201);

    $workJob = WorkJob::first();
    expect($workJob->quotation_id)->toBe($quotation->id);
});

// ── Validation ────────────────────────────────────────────────────

it('returns 422 when required fields are missing', function () {
    $this->actingAs($this->admin)
        ->postJson('/api/v1/work-jobs', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors([
            'first_name',
            'last_name',
            'phone_number',
            'service_type',
            'scheduled_date',
            'scheduled_time_from',
            'scheduled_time_until',
            'worker_ids',
        ]);
});

it('returns 422 when end time is before start time', function () use ($validPayload) {
    $this->actingAs($this->admin)
        ->postJson('/api/v1/work-jobs', array_merge($validPayload(), [
            'scheduled_time_from' => '14:00',
            'scheduled_time_until' => '10:00',
            'worker_ids' => $this->workers->pluck('id')->toArray(),
        ]))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['scheduled_time_until']);
});

it('returns 422 when worker does not exist', function () use ($validPayload) {
    $this->actingAs($this->admin)
        ->postJson('/api/v1/work-jobs', array_merge($validPayload(), [
            'worker_ids' => [999],
        ]))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['worker_ids.0']);
});

it('blocks work jobs when email and phone belong to different customers', function () use ($validPayload) {
    User::factory()->create([
        'role' => 'customer',
        'email' => 'job@example.com',
        'phone_number' => '+639111111111',
    ]);

    User::factory()->create([
        'role' => 'customer',
        'email' => 'other-job@example.com',
        'phone_number' => '+639222222222',
    ]);

    $this->actingAs($this->admin)
        ->postJson('/api/v1/work-jobs', [
            ...$validPayload(),
            'email' => 'job@example.com',
            'phone_number' => '+639222222222',
            'worker_ids' => $this->workers->pluck('id')->toArray(),
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['contact']);
});


it('requires the work job date to be on or after fabrication completion', function (int $offset, bool $allowed) use ($validPayload) {
    $completion = now()->addDays(5);
    $response = $this->actingAs($this->admin)->postJson('/api/v1/work-jobs', [
        ...$validPayload(),
        'worker_ids' => $this->workers->modelKeys(),
        'fabrication_status' => 'pending',
        'fabrication_expected_completion_date' => $completion->toDateString(),
        'scheduled_date' => $completion->copy()->addDays($offset)->toDateString(),
    ]);
    if ($allowed) {
        $response->assertCreated();
    } else {
        $response->assertUnprocessable()->assertJsonValidationErrors('scheduled_date');
        expect(WorkJob::count())->toBe(0);
    }
})->with([[-1, false], [0, true], [1, true]]);

it('rejects editing or rescheduling before fabrication completion', function (string $action) use ($validPayload) {
    $completion = now()->addDays(5)->toDateString();
    $job = WorkJob::factory()->create([
        'status' => WorkJobStatus::Confirmed,
        'scheduled_date' => now()->addDays(6)->toDateString(),
        'fabrication_status' => 'pending',
        'fabrication_expected_completion_date' => $completion,
    ]);
    $payload = [
        ...$validPayload(),
        'worker_ids' => $this->workers->modelKeys(),
        'fabrication_status' => 'pending',
        'fabrication_expected_completion_date' => $completion,
        'scheduled_date' => now()->addDays(4)->toDateString(),
        'reason' => 'Changing the installation date.',
    ];
    $url = "/api/v1/work-jobs/{$job->id}".($action === 'reschedule' ? '/reschedule' : '');
    $this->actingAs($this->admin)->patchJson($url, $payload)
        ->assertUnprocessable()->assertJsonValidationErrors('scheduled_date');
    expect($job->refresh()->scheduled_date)->toBe(now()->addDays(6)->toDateString());
})->with(['edit', 'reschedule']);
