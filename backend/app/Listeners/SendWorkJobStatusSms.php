<?php

namespace App\Listeners;

use App\Events\WorkJobStatusChanged;
use App\Enums\WorkJobStatus;
use App\Jobs\SendSmsJob;
use App\Services\SmsScheduleFormatter;

class SendWorkJobStatusSms
{
    public function handle(WorkJobStatusChanged $event): void
    {
        if ($event->workJob->phone_number) {
            $message = "SOG: Work job {$event->workJob->work_job_number} status: {$event->status->label()}.";

            if ($event->status === WorkJobStatus::Rescheduled) {
                $schedule = SmsScheduleFormatter::format($event->workJob->scheduled_date, $event->workJob->scheduled_time_from, $event->workJob->scheduled_time_until);
                if ($schedule) {
                    $message .= " New schedule: {$schedule}.";
                }
            }

            SendSmsJob::dispatch(
                $event->workJob->phone_number,
                $message
            );
        }
    }
}
