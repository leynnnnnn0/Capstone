<?php

namespace App\Services;

use App\Enums\AppointmentStatus;
use App\Events\AppointmentBooked;
use App\Events\AppointmentCancelled;
use App\Events\AppointmentConfirmed;
use App\Events\AppointmentRescheduled;
use App\Events\AppointmentStatusChanged;
use App\Events\AppointmentUpdated;
use App\Exceptions\InvalidStatusTransitionException;
use App\Exceptions\SlotFullException;
use App\Models\Appointment;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class AppointmentService
{
    public function __construct(
        private readonly QuotationService $quotationService,
        private readonly WorkerService $workerService
    ) {}

    /**
     * Create a customer appointment request.
     *
     * This also creates an initial quotation when the booking form or AR quote
     * flow includes product line items. After the transaction, an event is
     * dispatched so notifications and realtime UI updates stay outside the
     * database write path.
     */
    public function create(array $validated, ?User $actor = null): Appointment
    {
        $appointment = DB::transaction(function () use ($validated, $actor) {
            app(AppointmentAvailability::class)->lock($validated['appointment_date'] ?? $validated['preferred_date']);
            $status = AppointmentStatus::tryFrom($validated['status'] ?? AppointmentStatus::Pending->value) ?? AppointmentStatus::Pending;
            if (
                $status === AppointmentStatus::Pending
                && $actor?->isCustomer()
                && $actor->email_verified_at
                && strcasecmp((string) $actor->email, (string) ($validated['email'] ?? '')) === 0
                && ! empty($validated['appointment_date'])
                && ! empty($validated['appointment_time_from'])
            ) {
                $status = AppointmentStatus::Confirmed;
            }

            if (! empty($validated['appointment_date']) && ! empty($validated['appointment_time_from']) && isset($validated['travel_duration_minutes'])) {
                $start = CarbonImmutable::createFromFormat('Y-m-d H:i', "{$validated['appointment_date']} {$validated['appointment_time_from']}", 'Asia/Manila');
                $validated['appointment_time_until'] = $start->addMinutes(WorkerService::roundedDuration((int) $validated['travel_duration_minutes']))->format('H:i');
            }

            $appointment = Appointment::create([
                ...Arr::except($validated, ['items', 'worker_ids', 'quotation_notes', 'quotation_expires_at']),
                'status' => $status,
                'consent_given_at' => $validated['consent'] ? now() : null,
            ]);

            if (
                ! ($status === AppointmentStatus::Confirmed && ! empty($validated['worker_ids']))
                && ! empty($validated['appointment_date'])
                && ! empty($validated['appointment_time_from'])
                && ! empty($validated['appointment_time_until'])
            ) {
                DB::table('appointment_slot_locks')->insertOrIgnore([
                    'slot_date' => $validated['appointment_date'],
                    'slot_time' => $validated['appointment_time_from'],
                ]);
                DB::table('appointment_slot_locks')
                    ->where('slot_date', $validated['appointment_date'])
                    ->where('slot_time', $validated['appointment_time_from'])
                    ->lockForUpdate()
                    ->first();

                $workers = $this->workerService->getAvailable(
                    $validated['appointment_date'],
                    $validated['appointment_time_from'],
                    $validated['appointment_time_until'],
                    $appointment->id,
                );

                if ($workers->count() < WorkerService::APPOINTMENT_WORKER_COUNT) {
                    throw new SlotFullException('That appointment time is no longer available. Please choose another slot.');
                }

                $appointment->workers()->sync($workers->take(WorkerService::APPOINTMENT_WORKER_COUNT)->modelKeys());
            }

            if ($status === AppointmentStatus::Confirmed && ! empty($validated['worker_ids'])) {
                $appointment->workers()->sync($validated['worker_ids']);
            }


            if (! empty($validated['items'])) {
                $this->quotationService->create([
                    'appointment_id' => $appointment->id,
                    'items' => $validated['items'],
                    'notes' => $validated['quotation_notes'] ?? null,
                    'expires_at' => $validated['quotation_expires_at'] ?? null,
                ], $actor);
            }

            return $appointment;
        });

        if ($appointment->status === AppointmentStatus::Confirmed) {
            AppointmentConfirmed::dispatch($appointment, $actor);
        } else {
            AppointmentBooked::dispatch($appointment, $actor);
        }

        return $appointment;
    }

    /**
     * Update appointment details, staff assignments, and optional quotation items.
     *
     * Status changes create remarks and dispatch status events; normal edits
     * dispatch a simpler "details updated" event.
     */
    public function update(Appointment $appointment, array $validated, User $actor): Appointment
    {
        $originalStatus = $appointment->status;

        $updated = DB::transaction(function () use ($appointment, $validated, $actor, $originalStatus) {
            $appointment->update([
                ...Arr::except($validated, ['items', 'worker_ids', 'quotation_notes', 'quotation_expires_at']),
            ]);

            if (array_key_exists('worker_ids', $validated)) {
                $appointment->workers()->sync($validated['worker_ids'] ?? []);
            }

            if (
                $appointment->status === AppointmentStatus::Pending
                && ! empty($validated['appointment_date'])
                && ! empty($validated['appointment_time_from'])
                && ! empty($validated['appointment_time_until'])
            ) {
                $workers = $this->workerService->getAvailable(
                    $validated['appointment_date'],
                    $validated['appointment_time_from'],
                    $validated['appointment_time_until'],
                    $appointment->id,
                );

                if ($workers->count() < WorkerService::APPOINTMENT_WORKER_COUNT) {
                    throw new SlotFullException('That appointment time is no longer available. Please choose another slot.');
                }

                $appointment->workers()->sync($workers->take(WorkerService::APPOINTMENT_WORKER_COUNT)->modelKeys());
            }

            if (! empty($validated['items'])) {
                if ($appointment->quotation) {
                    $this->quotationService->update($appointment->quotation, [
                        'items' => $validated['items'],
                        'notes' => $validated['quotation_notes'] ?? null,
                        'expires_at' => $validated['quotation_expires_at'] ?? null,
                    ], $actor);
                } else {
                    $this->quotationService->create([
                        'appointment_id' => $appointment->id,
                        'items' => $validated['items'],
                        'notes' => $validated['quotation_notes'] ?? null,
                        'expires_at' => $validated['quotation_expires_at'] ?? null,
                    ], $actor);
                }
            }

            if ($appointment->fresh()->status !== $originalStatus) {
                $appointment->remarks()->create([
                    'user_id' => $actor->id,
                    'action' => $appointment->fresh()->status->value,
                    'message' => "Appointment status changed to {$appointment->fresh()->status->label()}.",
                ]);
            }

            return $appointment->fresh();
        });

        if ($updated->status !== $originalStatus) {
            AppointmentStatusChanged::dispatch(
                $updated,
                $updated->status,
                "Appointment status changed to {$updated->status->label()}.",
                $actor
            );
        } else {
            AppointmentUpdated::dispatch(
                $updated,
                'Appointment details updated.',
                $actor
            );
        }

        return $updated;
    }

    /**
     * Confirm an appointment and assign the staff who will visit the customer.
     */
    public function confirm(Appointment $appointment, array $data, User $actor): Appointment
    {

        $this->ensureCanTransition($appointment, AppointmentStatus::Confirmed);

        DB::transaction(function () use ($appointment, $data, $actor) {
            $this->ensureStaffSlotAvailable($appointment, $data);

            $appointment->update([
                'status' => AppointmentStatus::Confirmed,
                'appointment_date' => $data['appointment_date'],
                'appointment_time_from' => $data['appointment_time_from'],
                'appointment_time_until' => $data['appointment_time_until'],
            ]);

            $appointment->remarks()->create([
                'user_id' => $actor->id,
                'action' => AppointmentStatus::Confirmed->value,
                'message' => $data['remarks'] ?? 'Appointment confirmed.',
            ]);

            $appointment->workers()->sync($data['worker_ids']);
        });

        AppointmentConfirmed::dispatch($appointment->fresh(), $actor);

        return $appointment->fresh();
    }

    /**
     * Cancel an appointment with a required reason for audit/customer visibility.
     */
    public function cancel(Appointment $appointment, array $data, User $actor): Appointment
    {
        DB::transaction(function () use ($appointment, $data, $actor) {
            $appointment = $this->checkCustomerChangeCutoff($appointment, $actor);
            $this->ensureCanTransition($appointment, AppointmentStatus::Cancelled);

            $appointment->update(['status' => AppointmentStatus::Cancelled]);

            $appointment->remarks()->create([
                'user_id' => $actor->id,
                'action' => AppointmentStatus::Cancelled->value,
                'message' => $data['reason'],
            ]);
        });

        AppointmentCancelled::dispatch($appointment->fresh(), $actor);

        return $appointment->fresh();
    }

    /**
     * Reopen a cancelled/completed appointment when staff need to continue work.
     */
    public function reopen(Appointment $appointment, array $data, User $actor): Appointment
    {
        $this->ensureCanTransition($appointment, AppointmentStatus::Reopened);

        DB::transaction(function () use ($appointment, $data, $actor) {
            $message = $data['remarks'] ?? 'Appointment reopened.';

            $appointment->update(['status' => AppointmentStatus::Reopened]);

            $appointment->remarks()->create([
                'user_id' => $actor->id,
                'action' => AppointmentStatus::Reopened->value,
                'message' => $message,
            ]);
        });

        AppointmentStatusChanged::dispatch(
            $appointment->fresh(),
            AppointmentStatus::Reopened,
            $data['remarks'] ?? 'Appointment reopened.',
            $actor
        );

        return $appointment->fresh();
    }

    /**
     * Move an appointment to a new confirmed date/time window.
     */
    public function reschedule(Appointment $appointment, array $data, User $actor): Appointment
    {
        DB::transaction(function () use ($appointment, $data, $actor) {
            $appointment = $this->checkCustomerChangeCutoff($appointment, $actor);
            $this->ensureCanTransition($appointment, AppointmentStatus::Rescheduled);

            if (! $actor->isCustomer()) {
                $this->ensureStaffSlotAvailable($appointment, $data);
            }
            if ($actor->isCustomer()) {
                app(AppointmentAvailability::class)->lock($data['appointment_date']);
                $from = CarbonImmutable::parse("{$data['appointment_date']} {$data['appointment_time_from']}", 'Asia/Manila');
                $until = CarbonImmutable::parse("{$data['appointment_date']} {$data['appointment_time_until']}", 'Asia/Manila');
                $duration = (int) $from->diffInMinutes($until);
                $slots = $this->workerService->availableSlots($data['appointment_date'], $duration, $appointment->id);
                $slot = collect($slots)->first(fn ($slot) => $slot['start_time'] === $data['appointment_time_from'] && $slot['end_time'] === $data['appointment_time_until']);
                if (! $slot) {
                    throw new SlotFullException('That appointment time is no longer available. Please choose another slot.');
                }
                $workers = $this->workerService->getAvailable($data['appointment_date'], $data['appointment_time_from'], $data['appointment_time_until'], $appointment->id);
                $data['worker_ids'] = $workers->take(WorkerService::APPOINTMENT_WORKER_COUNT)->modelKeys();
            }

            $appointment->update([
                'status' => AppointmentStatus::Rescheduled,
                'appointment_date' => $data['appointment_date'],
                'appointment_time_from' => $data['appointment_time_from'],
                'appointment_time_until' => $data['appointment_time_until'],
            ]);

            if (isset($data['worker_ids'])) {
                $appointment->workers()->sync($data['worker_ids']);
            }

            $appointment->remarks()->create([
                'user_id' => $actor->id,
                'action' => AppointmentStatus::Rescheduled->value,
                'message' => $data['reason'],
            ]);
        });

        AppointmentRescheduled::dispatch($appointment->fresh(), $actor);

        return $appointment->fresh();
    }

    private function ensureStaffSlotAvailable(Appointment $appointment, array $data): void
    {
        app(AppointmentAvailability::class)->lock($data['appointment_date']);
        $from = CarbonImmutable::parse("{$data['appointment_date']} {$data['appointment_time_from']}", 'Asia/Manila');
        $until = CarbonImmutable::parse("{$data['appointment_date']} {$data['appointment_time_until']}", 'Asia/Manila');
        $duration = (int) $from->diffInMinutes($until);
        $ids = $data['worker_ids'] ?? $appointment->workers()->pluck('users.id')->all();
        $slots = $duration >= 20 && $duration <= 480 && $ids
            ? $this->workerService->availableSlots($data['appointment_date'], $duration, $appointment->id, false, $ids)
            : [];
        if (! collect($slots)->contains(fn ($slot) => $slot['start_time'] === $data['appointment_time_from'] && $slot['end_time'] === $data['appointment_time_until'])) {
            throw new SlotFullException('The selected staff are unavailable for this time. Please select an available slot.');
        }
    }

    public function markOnTheWay(Appointment $appointment, User $actor): Appointment
    {
        $this->ensureCanTransition($appointment, AppointmentStatus::OnTheWay);

        DB::transaction(function () use ($appointment, $actor) {
            $appointment->update(['status' => AppointmentStatus::OnTheWay]);

            $appointment->remarks()->create([
                'user_id' => $actor->id,
                'action' => AppointmentStatus::OnTheWay->value,
                'message' => 'Staff member is on the way.',
            ]);
        });

        AppointmentStatusChanged::dispatch(
            $appointment->fresh(),
            AppointmentStatus::OnTheWay,
            'Staff member is on the way.',
            $actor
        );

        return $appointment->fresh();
    }

    public function markInProgress(Appointment $appointment, User $actor): Appointment
    {
        $this->ensureCanTransition($appointment, AppointmentStatus::InProgress);

        DB::transaction(function () use ($appointment, $actor) {
            $appointment->update(['status' => AppointmentStatus::InProgress]);

            $appointment->remarks()->create([
                'user_id' => $actor->id,
                'action' => AppointmentStatus::InProgress->value,
                'message' => 'Job is now in progress.',
            ]);
        });

        AppointmentStatusChanged::dispatch(
            $appointment->fresh(),
            AppointmentStatus::InProgress,
            'Job is now in progress.',
            $actor
        );

        return $appointment->fresh();
    }

    public function markCompleted(Appointment $appointment, User $actor): Appointment
    {
        $this->ensureCanTransition($appointment, AppointmentStatus::Completed);

        DB::transaction(function () use ($appointment, $actor) {
            $appointment->update(['status' => AppointmentStatus::Completed]);

            $appointment->remarks()->create([
                'user_id' => $actor->id,
                'action' => AppointmentStatus::Completed->value,
                'message' => 'Appointment completed.',
            ]);
        });

        AppointmentStatusChanged::dispatch(
            $appointment->fresh(),
            AppointmentStatus::Completed,
            'Appointment completed.',
            $actor
        );

        return $appointment->fresh();
    }

    public function markNoShow(Appointment $appointment, array $data, User $actor): Appointment
    {
        $this->ensureCanTransition($appointment, AppointmentStatus::NoShow);

        $message = $data['remarks'] ?? 'Customer marked as no show.';

        DB::transaction(function () use ($appointment, $actor, $message) {
            $appointment->update(['status' => AppointmentStatus::NoShow]);

            $appointment->remarks()->create([
                'user_id' => $actor->id,
                'action' => AppointmentStatus::NoShow->value,
                'message' => $message,
            ]);
        });

        AppointmentStatusChanged::dispatch(
            $appointment->fresh(),
            AppointmentStatus::NoShow,
            $message,
            $actor
        );

        return $appointment->fresh();
    }

    private function checkCustomerChangeCutoff(Appointment $appointment, User $actor): Appointment
    {
        if (! $actor->isCustomer()) {
            return $appointment;
        }

        $appointment = Appointment::query()->lockForUpdate()->findOrFail($appointment->id);

        if ($appointment->customerChangeCutoffPassed()) {
            throw new InvalidStatusTransitionException(
                'You can cancel or reschedule only before the scheduled date, Philippine time.'
            );
        }

        return $appointment;
    }

    private function ensureCanTransition(
        Appointment $appointment,
        AppointmentStatus $next
    ): void {
        if (! $appointment->status->canTransitionTo($next)) {
            throw new InvalidStatusTransitionException(
                "Cannot move from {$appointment->status->label()} to {$next->label()}."
            );
        }
    }
}
