<?php

use App\Enums\AppointmentStatus;
use App\Models\Appointment;
use App\Models\User;
use App\Models\WorkJob;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('offers only slots shared by every selected worker and rejects conflicts', function (string $conflict, string $action) {
    $this->travelTo(\Carbon\Carbon::parse('2026-12-05 10:00:00', 'Asia/Manila'));
    $owner = User::factory()->create(['role' => 'owner']);
    $workers = User::factory(4)->create(['role' => 'staff']);
    $appointment = Appointment::factory()->create([
        'status' => $action === 'confirm' ? AppointmentStatus::Pending : AppointmentStatus::Confirmed,
        'appointment_date' => '2026-12-06', 'appointment_time_from' => '09:00', 'appointment_time_until' => '10:00',
    ]);
    $appointment->workers()->sync($workers->take(2)->modelKeys());
    $busy = $conflict === 'work_job'
        ? WorkJob::factory()->create(['status' => 'pending', 'scheduled_date' => '2026-12-06', 'scheduled_time_from' => '08:00', 'scheduled_time_until' => '17:00'])
        : Appointment::factory()->create(['status' => 'pending', 'appointment_date' => '2026-12-06', 'appointment_time_from' => '08:00', 'appointment_time_until' => '17:00']);
    $busy->workers()->sync([$workers->first()->id]);
    $query = http_build_query(['date' => '2026-12-06', 'month' => '2026-12', 'duration_minutes' => 60, 'worker_ids' => $workers->take(2)->modelKeys()]);
    $response = $this->actingAs($owner)->getJson("/api/v1/appointments/{$appointment->id}/available-slots?{$query}")
        ->assertOk()->assertJsonCount(0, 'slots');
    expect($response->json('disabled_dates'))->toContain('2026-12-06');
    $this->patchJson("/api/v1/appointments/{$appointment->id}/{$action}", [
        'appointment_date' => '2026-12-06', 'appointment_time_from' => '09:00', 'appointment_time_until' => '10:00',
        'worker_ids' => $workers->take(2)->modelKeys(), 'reason' => 'Schedule update.',
    ])->assertUnprocessable();
    expect($appointment->refresh()->remarks()->count())->toBe(0);

    $busy->update(['status' => 'cancelled']);
    $this->getJson("/api/v1/appointments/{$appointment->id}/available-slots?{$query}")
        ->assertOk()->assertJsonPath('slots.0.start_time', '08:00');
    $this->patchJson("/api/v1/appointments/{$appointment->id}/{$action}", [
        'appointment_date' => '2026-12-06', 'appointment_time_from' => '09:00', 'appointment_time_until' => '10:00',
        'worker_ids' => $workers->take(2)->modelKeys(), 'reason' => 'Schedule update.',
    ])->assertOk();
})->with(['appointment', 'work_job'])->with(['confirm', 'reschedule']);


it('excludes admin accounts from staff options and rejects assigning them', function () {
    $owner = User::factory()->create(['role' => 'owner']);
    $worker = User::factory()->create(['role' => 'staff']);
    $admin = User::factory()->create(['role' => 'admin']);
    $mixedRoleAdmin = User::factory()->create(['role' => 'staff']);
    $mixedRoleAdmin->assignRole(\Spatie\Permission\Models\Role::findOrCreate('admin', 'web'));
    $response = $this->actingAs($owner)->getJson('/api/v1/workers')->assertOk();
    expect(collect($response->json('data'))->pluck('id')->all())->toContain($worker->id)
        ->not->toContain($admin->id, $mixedRoleAdmin->id);
    $appointment = Appointment::factory()->create(['status' => AppointmentStatus::Pending]);
    $this->patchJson("/api/v1/appointments/{$appointment->id}/confirm", [
        'appointment_date' => now()->addDays(3)->toDateString(),
        'appointment_time_from' => '09:00', 'appointment_time_until' => '10:00',
        'worker_ids' => [$admin->id],
    ])->assertUnprocessable();
    expect($appointment->refresh()->status)->toBe(AppointmentStatus::Pending);
});
