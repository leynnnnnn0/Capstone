<?php

namespace App\Listeners;

use App\Events\WorkJobStatusChanged;
use App\Jobs\SendSmsJob;

class SendWorkJobStatusSms
{
    public function handle(WorkJobStatusChanged $event): void
    {
        if ($event->workJob->phone_number) {
            SendSmsJob::dispatch(
                $event->workJob->phone_number,
                "SOG: Work job {$event->workJob->work_job_number} status: {$event->status->label()}."
            );
        }
    }
}
