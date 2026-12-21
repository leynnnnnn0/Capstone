<?php

namespace App\Listeners;

use App\Events\BackJobCreated;
use App\Services\UniSmsService;
use App\Services\SmsScheduleFormatter;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Log;
use Throwable;

class SendBackJobCreatedSms implements ShouldQueue
{
    public function __construct(protected UniSmsService $sms) {}

    public function handle(BackJobCreated $event): void
    {
        $backJob = $event->backJob;

        try {
            if ($backJob->phone_number) {
                $schedule = SmsScheduleFormatter::format($backJob->scheduled_date, $backJob->scheduled_time_from, $backJob->scheduled_time_until);
                $scheduleText = $schedule ? " for {$schedule}" : '';
                $this->sms->send(
                    $backJob->phone_number,
                    "Hi {$backJob->first_name}, your back job (Ref: {$backJob->work_job_number}) has been scheduled{$scheduleText}. Please contact us if you need to make any changes. Thank you!"
                );
            }
        } catch (Throwable $e) {
            Log::warning('Failed to send back job creation SMS.', [
                'back_job_id' => $backJob->id,
                'error' => $e->getMessage(),
            ]);
        }
    }

}
