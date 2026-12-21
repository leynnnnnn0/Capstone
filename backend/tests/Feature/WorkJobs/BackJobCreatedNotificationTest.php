<?php

use App\Events\BackJobCreated;
use App\Mail\BackJobs\BackJobCreatedMail;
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

it('queues a creation email and sends a scheduling SMS for a back job', function () {
    $parent = WorkJob::factory()->completed()->create();
    $job = WorkJob::factory()->create([
        'parent_work_job_id' => $parent->id,
        'email' => 'customer@example.test',
        'phone_number' => '+639123456789',
    ]);

    BackJobCreated::dispatch($job);

    Mail::assertQueued(BackJobCreatedMail::class, fn ($mail) =>
        $mail->hasTo('customer@example.test') && $mail->backJob->id === $job->id
    );
    Mail::assertQueuedCount(1);
    $type = 'back job';
    Http::assertSent(fn ($request) => $request['recipient'] === $job->phone_number
        && str_contains($request['content'], $type)
        && str_contains($request['content'], $job->work_job_number));
    $html = (new BackJobCreatedMail($job))->render();
    expect($html)->toContain('Your '.$type.' is scheduled')
        ->toContain('/account/work-jobs/'.$job->id)
        ->toContain($job->work_job_number)
        ->toContain($parent->work_job_number);
    Mail::assertNotQueued(\App\Mail\WorkJobs\WorkJobCreatedMail::class);
});

it('skips absent contacts and keeps email independent from SMS failure', function () {
    $job = WorkJob::factory()->create(['email' => null, 'phone_number' => '']);
    BackJobCreated::dispatch($job);
    Mail::assertNothingQueued();
    Http::assertNothingSent();

    Http::fake(['*' => Http::response([], 500)]);
    $job->update(['email' => 'customer@example.test', 'phone_number' => '+639123456789']);
    BackJobCreated::dispatch($job);
    Mail::assertQueued(BackJobCreatedMail::class);
});
