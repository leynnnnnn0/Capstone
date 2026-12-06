<?php

namespace App\Services\Realtime;

use App\Events\RecordsChanged;
use App\Events\SystemNotificationCreated;
use App\Models\Appointment;
use App\Models\Payment;
use App\Models\PaymentRefund;
use App\Models\Quotation;
use App\Models\User;
use App\Models\WorkJob;
use App\Notifications\SystemNotification;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;
use Throwable;

class RealtimeNotificationService
{
    public function appointmentChanged(
        Appointment $appointment,
        string $action,
        string $message,
        ?User $actor = null
    ): void {
        $appointment->loadMissing(['workers', 'quotation', 'remarks.user']);

        $payload = [
            'type' => 'appointment',
            'action' => $action,
            'title' => "Appointment {$appointment->status->label()}",
            'message' => $message,
            'record_id' => $appointment->id,
            'record_number' => $appointment->appointment_number,
            'href' => "/dashboard/appointments/{$appointment->id}",
        ];

        $staff = $this->staffRecipients($appointment->workers, 'appointments.view', $actor);
        $customer = $this->customerUser($appointment);

        if ($staff->isNotEmpty()) {
            $staffPayload = $payload;
            if ($action === 'booked' || ($action === 'confirmed' && ($actor === null || $actor->isCustomer()))) {
                $staffPayload['title'] = 'Appointment booked by customer';
                $staffPayload['message'] = "{$appointment->full_name} booked an appointment.";
            } elseif ($action === 'confirmed') {
                $staffPayload['title'] = 'Appointment scheduled';
                $staffPayload['message'] = "The appointment for {$appointment->full_name} has been scheduled.";
            }
            $this->notify($this->withoutActor($staff, $actor), $staffPayload);
        }

        $isPendingBooking = $action === 'booked'
            && $appointment->status === \App\Enums\AppointmentStatus::Pending;
        if ($customer && ! $isPendingBooking && $this->shouldNotifyCustomer($actor)) {
            $this->notify(collect([$customer]), [
                ...$payload,
                'href' => "/account/appointments/{$appointment->id}",
            ]);
        }

        $this->broadcastChange($this->channels($staff, $customer), [
            'type' => 'appointment',
            'action' => $action,
            'id' => $appointment->id,
            'number' => $appointment->appointment_number,
        ]);
    }

    public function workJobChanged(
        WorkJob $workJob,
        string $action,
        string $message,
        ?User $actor = null
    ): void {
        $workJob->loadMissing(['workers', 'appointment']);

        $payload = [
            'type' => 'work_job',
            'action' => $action,
            'title' => "Work job {$workJob->status->label()}",
            'message' => $message,
            'record_id' => $workJob->id,
            'record_number' => $workJob->work_job_number,
            'href' => "/dashboard/work-jobs/{$workJob->id}",
        ];

        $staff = $this->staffRecipients($workJob->workers, 'work-jobs.view', $actor);
        $customer = $this->customerUserForWorkJob($workJob);

        if ($staff->isNotEmpty()) {
            $this->notify($this->withoutActor($staff, $actor), $payload);
        }

        if ($customer && $this->shouldNotifyCustomer($actor)) {
            $this->notify(collect([$customer]), [
                ...$payload,
                'href' => "/account/work-jobs/{$workJob->id}",
            ]);
        }

        $this->broadcastChange($this->channels($staff, $customer), [
            'type' => 'work_job',
            'action' => $action,
            'id' => $workJob->id,
            'appointment_id' => $workJob->appointment_id,
            'parent_work_job_id' => $workJob->parent_work_job_id,
            'number' => $workJob->work_job_number,
        ]);
    }

    public function quotationChanged(
        Quotation $quotation,
        string $action,
        string $message,
        ?User $actor = null
    ): void {
        $quotation->loadMissing(['appointment']);
        $appointment = $quotation->appointment;

        $payload = [
            'type' => 'quotation',
            'action' => $action,
            'title' => 'Quotation updated',
            'message' => $message,
            'record_id' => $quotation->id,
            'record_number' => $appointment?->appointment_number,
            'href' => $appointment ? "/dashboard/appointments/{$appointment->id}" : '/dashboard/appointments',
        ];

        $staff = $this->staffRecipients($appointment?->workers ?? collect(), 'quotations.view', $actor);
        $customer = $this->customerUser($appointment);

        if ($staff->isNotEmpty()) {
            $this->notify($this->withoutActor($staff, $actor), $payload);
        }

        if ($customer && $appointment && $this->shouldNotifyCustomer($actor)) {
            $this->notify(collect([$customer]), [
                ...$payload,
                'href' => "/account/appointments/{$appointment->id}",
            ]);
        }

        $this->broadcastChange($this->channels($staff, $customer), [
            'type' => 'quotation',
            'action' => $action,
            'id' => $quotation->id,
            'appointment_id' => $appointment?->id,
        ]);
    }

    public function paymentRecorded(
        Payment $payment,
        WorkJob $workJob,
        string $message,
        ?User $actor = null
    ): void {
        $workJob->loadMissing(['appointment']);

        $payload = [
            'type' => 'payment',
            'action' => 'paid',
            'title' => 'Payment recorded',
            'message' => $message,
            'record_id' => $payment->id,
            'record_number' => $payment->payment_number,
            'href' => "/dashboard/work-jobs/{$workJob->id}",
        ];

        $staff = $this->staffRecipients($workJob->workers, 'work-jobs.view', $actor);
        $customer = $this->customerUserForWorkJob($workJob);

        if ($staff->isNotEmpty()) {
            $this->notify($this->withoutActor($staff, $actor), $payload);
        }

        if ($customer && $this->shouldNotifyCustomer($actor)) {
            $this->notify(collect([$customer]), [
                ...$payload,
                'href' => "/account/work-jobs/{$workJob->id}",
            ]);
        }

        $this->broadcastChange($this->channels($staff, $customer), [
            'type' => 'work_job',
            'action' => 'payment_paid',
            'id' => $workJob->id,
            'appointment_id' => $workJob->appointment_id,
            'number' => $workJob->work_job_number,
        ]);
    }

    public function paymentRefunded(
        Payment $payment,
        PaymentRefund $refund,
        WorkJob $workJob,
        string $message,
        ?User $actor = null
    ): void {
        $workJob->loadMissing(['appointment']);

        $payload = [
            'type' => 'payment',
            'action' => 'refunded',
            'title' => 'Payment refunded',
            'message' => $message,
            'record_id' => $refund->id,
            'record_number' => $refund->refund_number,
            'href' => "/dashboard/work-jobs/{$workJob->id}",
        ];

        $staff = $this->staffRecipients($workJob->workers, 'payments.view', $actor);
        $customer = $this->customerUserForWorkJob($workJob);

        if ($staff->isNotEmpty()) {
            $this->notify($this->withoutActor($staff, $actor), $payload);
        }

        if ($customer && $this->shouldNotifyCustomer($actor)) {
            $this->notify(collect([$customer]), [
                ...$payload,
                'href' => "/account/work-jobs/{$workJob->id}",
            ]);
        }

        $this->broadcastChange($this->channels($staff, $customer), [
            'type' => 'work_job',
            'action' => 'payment_refunded',
            'id' => $workJob->id,
            'appointment_id' => $workJob->appointment_id,
            'payment_id' => $payment->id,
            'refund_id' => $refund->id,
            'number' => $workJob->work_job_number,
        ]);
    }

    private function notify(Collection $users, array $payload): void
    {
        $users
            ->unique('id')
            ->values()
            ->each(function (User $user) use ($payload) {
                $user->notify(new SystemNotification($payload));

                $notification = $user->notifications()->latest()->first();

                if ($notification && ! app()->environment('testing')) {
                    $this->safelyBroadcast(
                        fn () => SystemNotificationCreated::dispatch(
                            $user->id,
                            $notification,
                            $user->unreadNotifications()->count()
                        )
                    );
                }
            });
    }

    private function staffRecipients(Collection $assignedWorkers, string $permission, ?User $actor): Collection
    {
        if ($actor?->isStaff() && ! $actor->isOperationsAdmin()) {
            return collect();
        }

        $workers = $assignedWorkers
            ->filter(fn (User $user) => $user->isStaff() && $user->can($permission));

        if ($actor?->isOperationsAdmin()) {
            return $workers->unique('id')->values();
        }

        $adminsAndOwners = User::query()
            ->whereHas('roles', fn ($query) => $query->whereIn('name', ['admin', 'owner']))
            ->get()
            ->filter(fn (User $user) => $user->can($permission));

        return $adminsAndOwners
            ->merge($workers)
            ->unique('id')
            ->values();
    }

    private function shouldNotifyCustomer(?User $actor): bool
    {
        return $actor === null || ! $actor->isCustomer();
    }

    private function withoutActor(Collection $users, ?User $actor): Collection
    {
        if (! $actor) {
            return $users;
        }

        return $users->reject(fn (User $user) => $user->id === $actor->id)->values();
    }

    private function customerUser(?Appointment $appointment): ?User
    {
        if (! $appointment) {
            return null;
        }

        if ($appointment->user_id) {
            return User::find($appointment->user_id);
        }

        if (! $appointment->email && ! $appointment->phone_number) {
            return null;
        }

        return User::query()
            ->where(function ($query) use ($appointment) {
                if ($appointment->email) {
                    $query->whereRaw('lower(email) = ?', [strtolower($appointment->email)]);
                }

                if ($appointment->phone_number) {
                    $method = $appointment->email ? 'orWhereRaw' : 'whereRaw';
                    $query->{$method}(
                        $this->normalizedPhoneSql('phone_number').' = ?',
                        [$this->normalizePhone($appointment->phone_number)]
                    );
                }
            })
            ->where(function ($query) {
                $query->where('role', 'customer')
                    ->orWhereHas('roles', fn ($roleQuery) => $roleQuery->where('name', 'customer'));
            })
            ->first();
    }

    private function customerUserForWorkJob(WorkJob $workJob): ?User
    {
        if ($workJob->appointment) {
            return $this->customerUser($workJob->appointment);
        }

        if (! $workJob->email && ! $workJob->phone_number) {
            return null;
        }

        return User::query()
            ->where(function ($query) use ($workJob) {
                if ($workJob->email) {
                    $query->whereRaw('lower(email) = ?', [strtolower($workJob->email)]);
                }

                if ($workJob->phone_number) {
                    $method = $workJob->email ? 'orWhereRaw' : 'whereRaw';
                    $query->{$method}(
                        $this->normalizedPhoneSql('phone_number').' = ?',
                        [$this->normalizePhone($workJob->phone_number)]
                    );
                }
            })
            ->where(function ($query) {
                $query->where('role', 'customer')
                    ->orWhereHas('roles', fn ($roleQuery) => $roleQuery->where('name', 'customer'));
            })
            ->first();
    }

    private function normalizePhone(?string $phone): ?string
    {
        if (! $phone) {
            return null;
        }

        return preg_replace('/[\s().-]+/', '', $phone);
    }

    private function normalizedPhoneSql(string $column): string
    {
        return "replace(replace(replace(replace(replace({$column}, ' ', ''), '-', ''), '(', ''), ')', ''), '.', '')";
    }

    private function channels(Collection $users, ?User $customer = null): array
    {
        $channels = collect($users->map(fn (User $user) => "users.{$user->id}")->all());

        if ($customer) {
            $channels->push("users.{$customer->id}");
        }

        $channels->push('staff');

        return $channels->unique()->values()->all();
    }

    private function broadcastChange(array $channels, array $payload): void
    {
        if (app()->environment('testing')) {
            return;
        }

        $this->safelyBroadcast(fn () => RecordsChanged::dispatch($channels, [
            ...$payload,
            'occurred_at' => now()->toISOString(),
        ]));
    }

    private function safelyBroadcast(callable $broadcast): void
    {
        try {
            $broadcast();
        } catch (Throwable $exception) {
            report($exception);

            Log::warning('Realtime broadcast failed. Database notification was kept.', [
                'exception' => $exception::class,
                'message' => $exception->getMessage(),
            ]);
        }
    }
}
