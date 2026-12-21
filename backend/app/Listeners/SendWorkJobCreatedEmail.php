<?php

namespace App\Listeners;

use App\Events\WorkJobCreated;
use App\Mail\WorkJobs\WorkJobCreatedMail;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Mail;

class SendWorkJobCreatedEmail implements ShouldQueue
{
    public function handle(WorkJobCreated $event): void
    {
        if (! $event->workJob->email) {
            return;
        }

        Mail::to($event->workJob->email)->queue(new WorkJobCreatedMail($event->workJob));
    }
}
