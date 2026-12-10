<?php

namespace App\Listeners;

use App\Events\WorkJobCreated;
use App\Services\UniSmsService;
use App\Services\SmsScheduleFormatter;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Log;
use Throwable;

class SendWorkJobCreatedNotification implements ShouldQueue
{
    public function __construct(protected UniSmsService $sms) {}

    public function handle(WorkJobCreated $event): void
    {
        $workJob = $event->workJob;

        try {
            if ($workJob->phone_number) {
                $schedule = SmsScheduleFormatter::format($workJob->scheduled_date, $workJob->scheduled_time_from, $workJob->scheduled_time_until);
                $scheduleText = $schedule ? " for {$schedule}" : '';
                $this->sms->send(
                    $workJob->phone_number,
                    "Hi {$workJob->first_name}, your work job (Ref: {$workJob->work_job_number}) has been scheduled{$scheduleText}. Please contact us if you need to make any changes. Thank you!"
                );
            }
        } catch (Throwable $e) {
            Log::warning('Failed to send work job creation SMS.', [
                'work_job_id' => $workJob->id,
                'error' => $e->getMessage(),
            ]);
        }
    }

}
