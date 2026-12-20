<?php

use App\Models\Appointment;
use App\Models\User;
use App\Models\WorkJob;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;

uses(RefreshDatabase::class);

it('opens the Manila schedule using assigned dates and respects staff assignments', function (string $role) {
    $this->travelTo(Carbon::parse('2026-12-16 16:01:00 UTC'));
    $user = User::factory()->create(['role' => $role]);
    $appointment = Appointment::factory()->create([
        'preferred_date' => '2026-12-16',
        'appointment_date' => '2026-12-17',
        'status' => 'confirmed',
    ]);
    $job = WorkJob::factory()->create(['scheduled_date' => '2026-12-17', 'status' => 'rescheduled']);
    $appointment->workers()->attach($user);
    $job->workers()->attach($user);
    Appointment::factory()->create(['preferred_date' => '2026-12-17', 'appointment_date' => '2026-12-16']);
    WorkJob::factory()->create(['scheduled_date' => '2026-12-16']);
    if ($role === 'staff') {
        WorkJob::factory()->create(['scheduled_date' => '2026-12-17', 'status' => 'confirmed']);
    }

    $this->actingAs($user);
    foreach (['today', 'upcoming', 'ongoing'] as $filter) {
        $this->getJson("/api/v1/appointments?status={$filter}")->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $appointment->id);
        $this->getJson("/api/v1/work-jobs?status={$filter}")->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $job->id);
    }
})->with(['admin', 'owner', 'staff']);

it('filters customer records before pagination', function () {
    $customer = User::factory()->create(['role' => 'customer']);
    foreach (['pending', 'confirmed', 'completed', 'cancelled'] as $status) {
        Appointment::factory()->create(['user_id' => $customer->id, 'status' => $status]);
        WorkJob::factory()->create(['user_id' => $customer->id, 'status' => $status]);
    }
    $this->actingAs($customer);
    foreach (['pending' => 'pending', 'active' => 'confirmed', 'completed' => 'completed'] as $filter => $status) {
        $this->getJson("/api/v1/customer/appointments?status={$filter}&per_page=1")
            ->assertOk()->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.status', $status);
    }
    $this->getJson('/api/v1/customer/work-jobs?status=active&per_page=1')
        ->assertOk()->assertJsonPath('meta.total', 2);
});
