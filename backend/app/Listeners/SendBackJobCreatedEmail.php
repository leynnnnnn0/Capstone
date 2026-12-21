<?php

namespace App\Listeners;

use App\Events\BackJobCreated;
use App\Mail\BackJobs\BackJobCreatedMail;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Mail;

class SendBackJobCreatedEmail implements ShouldQueue
{
    public function handle(BackJobCreated $event): void
    {
        if (! $event->backJob->email) {
            return;
        }

        Mail::to($event->backJob->email)->queue(new BackJobCreatedMail($event->backJob));
    }
}
