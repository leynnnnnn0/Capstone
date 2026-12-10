<?php

namespace App\Listeners;

use App\Events\WorkJobFabricationUpdated;
use App\Jobs\SendSmsJob;

class SendWorkJobFabricationSms
{
    public function handle(WorkJobFabricationUpdated $event): void
    {
        if ($event->workJob->phone_number) {
            SendSmsJob::dispatch(
                $event->workJob->phone_number,
                "SOG: Work job {$event->workJob->work_job_number} fabrication: {$event->status->label()}."
            );
        }
    }
}
