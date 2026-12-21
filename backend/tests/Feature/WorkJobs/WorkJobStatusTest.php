<?php
// tests/Feature/WorkJobs/WorkJobStatusTest.php

use App\Enums\FabricationStatus;
use App\Enums\WorkJobStatus;
use App\Models\User;
use App\Models\WorkJob;
use App\Models\WorkJobWarranty;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    Illuminate\Support\Facades\Http::fake(['unismsapi.com/*' => Illuminate\Support\Facades\Http::response([], 200)]);
    $this->admin = User::factory()->create(['role' => 'owner']);
});

it('confirms a pending work job', function () {
    $workJob = WorkJob::factory()->create(['status' => WorkJobStatus::Pending]);

    $this->actingAs($this->admin)
        ->patchJson("/api/v1/work-jobs/{$workJob->id}/confirm", [
            'remarks' => 'Work job schedule confirmed.',
        ])
        ->assertStatus(200)
        ->assertJsonPath('data.status', WorkJobStatus::Confirmed->value);

    expect($workJob->fresh()->status)->toBe(WorkJobStatus::Confirmed);
});

it('marks confirmed work job as on the way', function (FabricationStatus $fabricationStatus) {
    $workJob = WorkJob::factory()->create([
        'status' => WorkJobStatus::Confirmed,
        'fabrication_status' => $fabricationStatus,
    ]);

    $this->actingAs($this->admin)
        ->patchJson("/api/v1/work-jobs/{$workJob->id}/on-the-way")
        ->assertStatus(200)
        ->assertJsonPath('data.status', WorkJobStatus::OnTheWay->value);

    expect($workJob->fresh()->status)->toBe(WorkJobStatus::OnTheWay);
})->with(['no fabrication required' => FabricationStatus::NotRequired, 'ready for installation' => FabricationStatus::ReadyForInstallation]);

it('blocks travel while fabrication is incomplete', function () {
    $workJob = WorkJob::factory()->create([
        'status' => WorkJobStatus::Confirmed,
        'fabrication_status' => FabricationStatus::QualityCheck,
    ]);

    $this->actingAs($this->admin)
        ->patchJson("/api/v1/work-jobs/{$workJob->id}/on-the-way")
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Fabrication must be complete before marking this work job as on the way.');

    expect($workJob->fresh()->status)->toBe(WorkJobStatus::Confirmed);
    expect($workJob->remarks()->exists())->toBeFalse();
});

it('marks on the way work job as in progress', function () {
    $workJob = WorkJob::factory()->create(['status' => WorkJobStatus::OnTheWay]);

    $this->actingAs($this->admin)
        ->patchJson("/api/v1/work-jobs/{$workJob->id}/in-progress", [
            'remarks' => 'Installer started site preparation.',
        ])
        ->assertStatus(200)
        ->assertJsonPath('data.status', WorkJobStatus::InProgress->value);

    expect($workJob->fresh()->status)->toBe(WorkJobStatus::InProgress);
    expect($workJob->fresh()->remarks)->toHaveCount(1);
    expect($workJob->fresh()->remarks()->first()->action)->toBe(WorkJobStatus::InProgress->value);
    expect($workJob->fresh()->remarks()->first()->user_id)->toBe($this->admin->id);
    expect($workJob->fresh()->remarks()->first()->message)->toBe('Installer started site preparation.');
});

it('cannot mark confirmed work job as in progress', function () {
    $workJob = WorkJob::factory()->create(['status' => WorkJobStatus::Confirmed]);

    $this->actingAs($this->admin)
        ->patchJson("/api/v1/work-jobs/{$workJob->id}/in-progress")
        ->assertStatus(422);
});

it('marks in progress work job as completed', function () {
    $workJob = WorkJob::factory()->inProgress()->create();

    $this->actingAs($this->admin)
        ->patchJson("/api/v1/work-jobs/{$workJob->id}/complete")
        ->assertStatus(200)
        ->assertJsonPath('data.status', WorkJobStatus::Completed->value)
        ->assertJsonPath('data.warranty.status', 'active');

    expect($workJob->fresh()->status)->toBe(WorkJobStatus::Completed);
    expect($workJob->fresh()->warranty()->exists())->toBeTrue();
    expect($workJob->fresh()->remarks)->toHaveCount(1);
    expect($workJob->fresh()->remarks()->first()->action)->toBe(WorkJobStatus::Completed->value);
});

it('does not issue a separate warranty for completed back jobs', function () {
    $source = WorkJob::factory()->completed()->create();
    $backJob = WorkJob::factory()->inProgress()->create([
        'parent_work_job_id' => $source->id,
    ]);

    $this->actingAs($this->admin)
        ->patchJson("/api/v1/work-jobs/{$backJob->id}/complete")
        ->assertStatus(200)
        ->assertJsonPath('data.status', WorkJobStatus::Completed->value)
        ->assertJsonPath('data.warranty', null);

    expect(
        WorkJobWarranty::query()->where('work_job_id', $backJob->id)->exists()
    )->toBeFalse();
});

it('cannot mark pending work job as completed', function () {
    $workJob = WorkJob::factory()->create(['status' => WorkJobStatus::Pending]);

    $this->actingAs($this->admin)
        ->patchJson("/api/v1/work-jobs/{$workJob->id}/complete")
        ->assertStatus(422);
});

it('cancels a confirmed work job', function () {
    $workJob = WorkJob::factory()->create(['status' => WorkJobStatus::Confirmed]);

    $this->actingAs($this->admin)
        ->patchJson("/api/v1/work-jobs/{$workJob->id}/cancel")
        ->assertStatus(200)
        ->assertJsonPath('data.status', WorkJobStatus::Cancelled->value);

    expect($workJob->fresh()->remarks)->toHaveCount(1);
    expect($workJob->fresh()->remarks()->first()->action)->toBe(WorkJobStatus::Cancelled->value);
});

it('cannot cancel an in progress work job', function () {
    $workJob = WorkJob::factory()->inProgress()->create();

    $this->actingAs($this->admin)
        ->patchJson("/api/v1/work-jobs/{$workJob->id}/cancel")
        ->assertStatus(422);
});

it('marks confirmed work job as no show', function () {
    $workJob = WorkJob::factory()->create(['status' => WorkJobStatus::Confirmed]);

    $this->actingAs($this->admin)
        ->patchJson("/api/v1/work-jobs/{$workJob->id}/no-show", [
            'remarks' => 'Customer was unavailable.',
        ])
        ->assertStatus(200)
        ->assertJsonPath('data.status', WorkJobStatus::NoShow->value);

    expect($workJob->fresh()->status)->toBe(WorkJobStatus::NoShow);
});

it('reopens a cancelled work job', function () {
    $workJob = WorkJob::factory()->cancelled()->create();

    $this->actingAs($this->admin)
        ->patchJson("/api/v1/work-jobs/{$workJob->id}/reopen", [
            'remarks' => 'Incorrect cancellation.',
        ])
        ->assertStatus(200)
        ->assertJsonPath('data.status', WorkJobStatus::Reopened->value);

    expect($workJob->fresh()->status)->toBe(WorkJobStatus::Reopened);
});

it('allows management to reopen a no show work job without replacing its details', function (string $role) {
    $user = User::factory()->create(['role' => $role]);
    $workJob = WorkJob::factory()->create([
        'status' => WorkJobStatus::NoShow,
        'fabrication_status' => FabricationStatus::ReadyForInstallation,
    ]);
    $workJob->remarks()->create([
        'user_id' => $user->id,
        'action' => 'no_show',
        'message' => 'Customer was unavailable.',
    ]);
    $before = $workJob->getAttributes();

    $this->actingAs($user)
        ->patchJson("/api/v1/work-jobs/{$workJob->id}/reopen", [
            'remarks' => 'Customer requested another visit.',
        ])
        ->assertOk()
        ->assertJsonPath('data.status', WorkJobStatus::Reopened->value);

    $workJob->refresh();
    foreach (['work_job_number', 'quotation_id', 'scheduled_date', 'scheduled_time_from', 'fabrication_status'] as $field) {
        expect($workJob->getRawOriginal($field))->toBe($before[$field]);
    }
    expect($workJob->remarks()->where('action', 'no_show')->exists())->toBeTrue();
    expect($workJob->remarks()->where('action', 'reopened')->where('message', 'Customer requested another visit.')->exists())->toBeTrue();
})->with(['admin', 'owner']);

it('prevents staff from reopening no show work jobs', function () {
    $worker = User::factory()->create(['role' => 'staff']);
    $workJob = WorkJob::factory()->create(['status' => WorkJobStatus::NoShow]);
    $workJob->workers()->attach($worker);
    $this->actingAs($worker)
        ->patchJson("/api/v1/work-jobs/{$workJob->id}/reopen")
        ->assertForbidden();
    expect($workJob->fresh()->status)->toBe(WorkJobStatus::NoShow);
});

it('prevents reopening completed work jobs', function () {
    $workJob = WorkJob::factory()->completed()->create();
    $this->actingAs($this->admin)
        ->patchJson("/api/v1/work-jobs/{$workJob->id}/reopen")
        ->assertUnprocessable();
    expect($workJob->fresh()->status)->toBe(WorkJobStatus::Completed);
});

it('cannot cancel a completed work job', function () {
    $workJob = WorkJob::factory()->completed()->create();

    $this->actingAs($this->admin)
        ->patchJson("/api/v1/work-jobs/{$workJob->id}/cancel")
        ->assertStatus(422);
});


it('reschedules work jobs and can proceed without reconfirmation', function (bool $backJob) {
    $worker = User::factory()->create(['role' => 'staff']);
    $job = WorkJob::factory()->create([
        'status' => WorkJobStatus::Confirmed,
        'fabrication_status' => FabricationStatus::NotRequired,
        'parent_work_job_id' => $backJob ? WorkJob::factory()->completed()->create()->id : null,
    ]);
    $job->workers()->sync([$worker->id]);
    $payload = [
        'scheduled_date' => now()->addDays(5)->toDateString(),
        'scheduled_time_from' => '10:00', 'scheduled_time_until' => '11:00',
        'worker_ids' => [$worker->id], 'reason' => 'Customer requested a different visit date.',
    ];
    $url = "/api/v1/work-jobs/{$job->id}/reschedule";
    $this->actingAs($worker)->patchJson($url, $payload)->assertForbidden();
    $this->actingAs($this->admin)->patchJson($url, $payload)->assertOk()
        ->assertJsonPath('data.status', 'rescheduled')->assertJsonPath('data.scheduled_date', $payload['scheduled_date']);
    $this->patchJson($url, [...$payload, 'scheduled_date' => now()->addDays(6)->toDateString()])->assertOk();
    $this->patchJson("/api/v1/work-jobs/{$job->id}/on-the-way")->assertOk()->assertJsonPath('data.status', 'on_the_way');
})->with([false, true]);
