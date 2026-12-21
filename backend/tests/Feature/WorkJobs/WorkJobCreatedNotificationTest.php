<?php

use App\Events\WorkJobCreated;
use App\Mail\WorkJobs\WorkJobCreatedMail;
use App\Models\WorkJob;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;

uses(RefreshDatabase::class);

beforeEach(function () {
    config(['services.unisms.secret_key' => 'test-only', 'app.frontend_url' => 'https://example.test']);
    Http::fake(['*' => Http::response([], 200)]);
    Mail::fake();
});

it('queues a creation email and sends a scheduling SMS for a work job', function () {
    $job = WorkJob::factory()->create([
        'email' => 'customer@example.test',
        'phone_number' => '+639123456789',
    ]);

    WorkJobCreated::dispatch($job);

    Mail::assertQueued(WorkJobCreatedMail::class, fn ($mail) =>
        $mail->hasTo('customer@example.test') && $mail->workJob->id === $job->id
    );
    Mail::assertQueuedCount(1);
    $type = 'work job';
    Http::assertSent(fn ($request) => $request['recipient'] === $job->phone_number
        && str_contains($request['content'], $type)
        && str_contains($request['content'], $job->work_job_number));
    $html = (new WorkJobCreatedMail($job))->render();
    expect($html)->toContain('Your '.$type.' is scheduled')
        ->toContain('/account/work-jobs/'.$job->id)
        ->toContain($job->work_job_number);
});

it('skips absent contacts and keeps email independent from SMS failure', function () {
    $job = WorkJob::factory()->create(['email' => null, 'phone_number' => '']);
    WorkJobCreated::dispatch($job);
    Mail::assertNothingQueued();
    Http::assertNothingSent();

    Http::fake(['*' => Http::response([], 500)]);
    $job->update(['email' => 'customer@example.test', 'phone_number' => '+639123456789']);
    WorkJobCreated::dispatch($job);
    Mail::assertQueued(WorkJobCreatedMail::class);
});
