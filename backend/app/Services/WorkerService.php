<?php

namespace App\Services;

use App\Enums\AppointmentStatus;
use App\Enums\WorkJobStatus;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;

class WorkerService
{
    public const APPOINTMENT_WORKER_COUNT = 2;

    public function getAvailable(
        string $date,
        string $from,
        string $to,
        ?int $excludeAppointmentId = null,
        ?int $excludeWorkJobId = null
    ): Collection {
        return User::query()
            ->where(function ($query) {
                $query
                    ->whereIn('role', ['staff', 'owner'])
                    ->orWhereHas('roles', fn ($query) => $query->whereIn('name', ['staff', 'owner']));
            })
            ->where('role', '!=', 'admin')
            ->whereDoesntHave('roles', fn ($query) => $query->where('name', 'admin'))
            ->whereDoesntHave('appointments', function ($query) use ($date, $from, $to, $excludeAppointmentId) {
                $query->where('appointment_date', $date)
                    ->where('appointment_time_from', '<', $to)
                    ->where('appointment_time_until', '>', $from)
                    ->whereIn('status', [
                        AppointmentStatus::Pending->value,
                        AppointmentStatus::Confirmed->value,
                        AppointmentStatus::Rescheduled->value,
                        AppointmentStatus::OnTheWay->value,
                        AppointmentStatus::InProgress->value,
                        AppointmentStatus::Reopened->value,
                    ])
                    ->when(
                        $excludeAppointmentId,
                        fn ($q) => $q->where('appointments.id', '!=', $excludeAppointmentId)
                    );
            })
            ->whereDoesntHave('workJobs', function ($query) use ($date, $from, $to, $excludeWorkJobId) {
                $query->where('scheduled_date', $date)
                    ->where('scheduled_time_from', '<', $to)
                    ->where('scheduled_time_until', '>', $from)
                    ->whereIn('status', [
                        WorkJobStatus::Pending->value,
                        WorkJobStatus::Confirmed->value,
                        WorkJobStatus::Rescheduled->value,
                        WorkJobStatus::OnTheWay->value,
                        WorkJobStatus::InProgress->value,
                        WorkJobStatus::Reopened->value,
                    ])
                    ->when(
                        $excludeWorkJobId,
                        fn ($q) => $q->where('work_jobs.id', '!=', $excludeWorkJobId)
                    );
            })
            ->get(['id', 'first_name', 'last_name']);
    }

    public function availableSlots(string $date, int $durationMinutes, ?int $excludeAppointmentId = null, bool $stopAfterFirst = false, array $requiredWorkerIds = []): array
    {
        $durationMinutes = self::roundedDuration($durationMinutes);
        $slots = [];
        $start = CarbonImmutable::createFromFormat('Y-m-d H:i', "{$date} 08:00", 'Asia/Manila');
        $closing = CarbonImmutable::createFromFormat('Y-m-d H:i', "{$date} 17:00", 'Asia/Manila');
        $now = CarbonImmutable::now('Asia/Manila');
        for ($cursor = $start; $cursor->addMinutes($durationMinutes)->lte($closing); $cursor = $cursor->addMinutes(30)) {
            if ($cursor->lte($now)) {
                continue;
            }

            $from = $cursor->format('H:i');
            $until = $cursor->addMinutes($durationMinutes)->format('H:i');
            $workers = $this->getAvailable($date, $from, $until, $excludeAppointmentId);

            $hasWorkers = $requiredWorkerIds
                ? empty(array_diff($requiredWorkerIds, $workers->modelKeys()))
                : $workers->count() >= self::APPOINTMENT_WORKER_COUNT;
            if ($hasWorkers) {
                $slots[] = [
                    'start_time' => $from,
                    'end_time' => $until,
                    'available_workers' => $workers->count(),
                ];
                if ($stopAfterFirst) {
                    break;
                }
            }
        }

        return $slots;
    }

    public static function roundedDuration(int $minutes): int
    {
        return (int) (ceil($minutes / 5) * 5);
    }
}
