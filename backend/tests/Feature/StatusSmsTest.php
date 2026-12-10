<?php

use App\Enums\AppointmentStatus;
use App\Enums\FabricationStatus;
use App\Enums\WorkJobStatus;
use App\Events\AppointmentCancelled;
use App\Events\AppointmentRescheduled;
use App\Events\AppointmentStatusChanged;
use App\Events\WorkJobFabricationUpdated;
use App\Events\WorkJobStatusChanged;
use App\Jobs\SendSmsJob;
use App\Models\Appointment;
use App\Models\WorkJob;
use App\Services\SmsScheduleFormatter;
use Illuminate\Support\Facades\Queue;

it('queues status updates independently of the customer email', function () {
    Queue::fake();
    $appointment = new Appointment(['phone_number' => '09123456789', 'appointment_number' => 'APT-1', 'appointment_date' => '2026-12-15', 'appointment_time_from' => '09:00', 'appointment_time_until' => '10:00']);
    $workJob = new WorkJob(['phone_number' => '09123456789', 'work_job_number' => 'JOB-1']);

    (new \App\Listeners\SendAppointmentStatusSms)->handle(new AppointmentStatusChanged($appointment, AppointmentStatus::OnTheWay, 'On the way'));
    (new \App\Listeners\SendAppointmentCancelledSms)->handle(new AppointmentCancelled($appointment));
    (new \App\Listeners\SendAppointmentRescheduledSms)->handle(new AppointmentRescheduled($appointment));
    (new \App\Listeners\SendWorkJobStatusSms)->handle(new WorkJobStatusChanged($workJob, WorkJobStatus::Completed, 'Completed'));
    (new \App\Listeners\SendWorkJobFabricationSms)->handle(new WorkJobFabricationUpdated($workJob, FabricationStatus::InProgress, 'In progress'));

    Queue::assertPushed(SendSmsJob::class, 5);
    Queue::assertPushed(SendSmsJob::class, fn ($job) => str_contains($job->message, 'December 15, 2026 9:00 am - 10:00 am') && $job->recipient === '09123456789');
    Queue::assertPushed(SendSmsJob::class, fn ($job) => str_contains($job->message, 'fabrication: Fabrication in Progress'));
});

it('does not queue an sms when the customer has no phone number', function () {
    Queue::fake();
    (new \App\Listeners\SendAppointmentStatusSms)->handle(new AppointmentStatusChanged(new Appointment(['appointment_number' => 'APT-2']), AppointmentStatus::Completed, 'Completed'));
    Queue::assertNotPushed(SendSmsJob::class);
});

it('formats a complete schedule and handles missing values', function () {
    expect(SmsScheduleFormatter::format('2026-08-19', '15:00:00', '16:00:00'))
        ->toBe('August 19, 2026 3:00 pm - 4:00 pm')
        ->and(SmsScheduleFormatter::format(null, '15:00', '16:00'))->toBeNull();
});

it('includes the new schedule when a work job is rescheduled', function () {
    Queue::fake();
    $workJob = new WorkJob([
        'phone_number' => '09123456789',
        'work_job_number' => 'JOB-1',
        'scheduled_date' => '2026-08-19',
        'scheduled_time_from' => '15:00:00',
        'scheduled_time_until' => '16:00:00',
    ]);

    (new \App\Listeners\SendWorkJobStatusSms)->handle(new WorkJobStatusChanged($workJob, WorkJobStatus::Rescheduled, 'Rescheduled'));

    Queue::assertPushed(SendSmsJob::class, fn ($job) => str_contains($job->message, 'August 19, 2026 3:00 pm - 4:00 pm'));
});
