<?php

namespace App\Http\Controllers\Customer;

use App\Enums\AppointmentStatus;
use App\Events\AppointmentUpdated;
use App\Events\QuotationChanged;
use App\Events\QuotationSignatureInvalidated;
use App\Exceptions\InvalidStatusTransitionException;
use App\Exceptions\SlotFullException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Appointments\CancelAppointmentRequest;
use App\Http\Requests\Customer\RescheduleCustomerAppointmentRequest;
use App\Http\Requests\Customer\StoreCustomerAppointmentRequest;
use App\Http\Requests\Customer\UpdateCustomerAppointmentRequest;
use App\Http\Resources\AppointmentResource;
use App\Models\Appointment;
use App\Services\AppointmentService;
use App\Services\Customer\CustomerRecordAccess;
use App\Services\QuotationService;
use App\Services\WorkerService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class CustomerAppointmentController extends Controller
{
    private const APPOINTMENT_RELATIONS = [
        'workJob',
        'quotation.quotation_items.options',
        'quotation.quotation_items.product.product_images',
        'quotation.quotation_items.before_images',
        'quotation.quotation_items.after_images',
        'workers',
        'remarks.user',
    ];

    public function __construct(
        private readonly AppointmentService $appointmentService,
        private readonly CustomerRecordAccess $recordAccess,
        private readonly QuotationService $quotationService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $appointments = $this->recordAccess
            ->appointmentsFor($request->user())
            ->with(self::APPOINTMENT_RELATIONS)
            ->latest()
            ->paginate((int) $request->input('per_page', 10))
            ->withQueryString();

        return response()->json(AppointmentResource::collection($appointments)->response()->getData(true));
    }

    public function store(StoreCustomerAppointmentRequest $request): JsonResponse
    {
        $user = $request->user();
        $payload = [
            ...$request->validated(),
            'user_id' => $user->id,
            'status' => AppointmentStatus::Pending->value,
            'email' => $request->validated('email') ?: $user->email,
            'phone_number' => $request->validated('phone_number') ?: $user->phone_number,
        ];
        unset($payload['worker_ids']);

        try {
            $appointment = $this->appointmentService->create($payload, $user)
                ->load(self::APPOINTMENT_RELATIONS);

            return response()->json([
                'message' => 'Appointment successfully created.',
                'data' => new AppointmentResource($appointment),
            ], 201);
        } catch (SlotFullException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function show(Request $request, Appointment $appointment): JsonResponse
    {
        abort_unless($this->recordAccess->canAccessAppointment($request->user(), $appointment), 404);

        $appointment->load(self::APPOINTMENT_RELATIONS);

        return response()->json(['data' => new AppointmentResource($appointment)]);
    }

    public function approveQuotation(Request $request, Appointment $appointment): JsonResponse
    {
        $customer = $request->user();
        abort_unless($this->recordAccess->canAccessAppointment($customer, $appointment), 404);

        $validated = $request->validate([
            'item_ids' => ['required', 'array', 'min:1'],
            'item_ids.*' => ['required', 'integer', 'distinct'],
        ]);

        DB::transaction(function () use ($appointment, $customer, $validated) {
            $appointment = Appointment::query()->lockForUpdate()->findOrFail($appointment->id);
            abort_unless($this->recordAccess->canAccessAppointment($customer, $appointment), 404);
            abort_if(
                $appointment->status !== AppointmentStatus::Completed || $appointment->workJob()->exists(),
                422,
                'Quotations can be approved after inspection and before a work job is created.'
            );

            $quotation = $appointment->quotation()->lockForUpdate()->firstOrFail();
            abort_if($quotation->expires_at?->lt(today()), 422, 'This quotation has expired.');

            $items = $quotation->quotation_items()->orderBy('id')->lockForUpdate()->get();
            $reviewedIds = collect($validated['item_ids'])->map(fn ($id) => (int) $id)->sort()->values()->all();

            abort_if(
                $items->modelKeys() !== $reviewedIds
                    || $items->contains(fn ($item) => ! in_array($item->status, ['for_acceptance', 'approved'], true)),
                409,
                'The quotation has changed. Review the latest items before approving.'
            );

            $pending = $items->where('status', 'for_acceptance');
            if ($pending->isEmpty()) {
                return;
            }

            foreach ($pending as $item) {
                $item->update(['status' => 'approved']);
            }

            $reason = 'Quotation approval changed. Please review and sign again.';
            $invalidated = $quotation->invalidateSignature($reason);

            DB::afterCommit(function () use ($quotation, $customer, $invalidated, $reason) {
                $quotation->load(['appointment', 'quotation_items.options']);
                if ($invalidated) {
                    QuotationSignatureInvalidated::dispatch($quotation, $reason, $customer);
                }
                QuotationChanged::dispatch($quotation, 'item_approved', 'Customer approved the quotation.', $customer);
            });
        });

        return $this->show($request, $appointment);
    }

    public function update(UpdateCustomerAppointmentRequest $request, Appointment $appointment): JsonResponse
    {
        abort_unless($this->recordAccess->canAccessAppointment($request->user(), $appointment), 404);

        if ($appointment->status !== AppointmentStatus::Pending) {
            return response()->json([
                'message' => 'Only pending appointments can be edited.',
            ], 422);
        }

        $appointment = DB::transaction(function () use ($appointment, $request) {
            $validated = $request->validated();

            if (($validated['preferred_date'] ?? $appointment->preferred_date) !== $appointment->preferred_date || ($validated['preferred_time'] ?? $appointment->preferred_time) !== $appointment->preferred_time) {
                app(\App\Services\AppointmentAvailability::class)->lockAndEnsure($validated['preferred_date'], $validated['preferred_time'], $appointment->id);
            }
            $start = CarbonImmutable::createFromFormat('Y-m-d H:i', "{$validated['appointment_date']} {$validated['appointment_time_from']}", 'Asia/Manila');
            $until = $start->addMinutes(WorkerService::roundedDuration((int) $validated['travel_duration_minutes']))->format('H:i');
            $workers = app(WorkerService::class)->getAvailable(
                $validated['appointment_date'],
                $validated['appointment_time_from'],
                $until,
                $appointment->id,
            );
            if ($workers->isEmpty()) {
                throw new SlotFullException('That appointment time is no longer available. Please choose another slot.');
            }
            $appointment->update([
                ...Arr::except($validated, ['items', 'travel_duration_minutes']),
                'appointment_time_until' => $until,
            ]);
            $appointment->workers()->sync([$workers->first()->id]);

            if (!empty($validated['items'])) {
                if ($appointment->quotation) {
                    $this->quotationService->update($appointment->quotation, [
                        'items' => $validated['items'],
                    ], $request->user());
                } else {
                    $this->quotationService->create([
                        'appointment_id' => $appointment->id,
                        'items' => $validated['items'],
                    ], $request->user());
                }
            }

            return $appointment->fresh(self::APPOINTMENT_RELATIONS);
        });

        AppointmentUpdated::dispatch(
            $appointment,
            'Customer updated appointment details.',
            $request->user()
        );

        return response()->json(['data' => new AppointmentResource($appointment)]);
    }

    public function cancel(CancelAppointmentRequest $request, Appointment $appointment): JsonResponse
    {
        abort_unless($this->recordAccess->canAccessAppointment($request->user(), $appointment), 404);

        try {
            $appointment = $this->appointmentService
                ->cancel($appointment, $request->validated(), $request->user())
                ->load(self::APPOINTMENT_RELATIONS);

            return response()->json([
                'message' => 'Appointment cancelled.',
                'data' => new AppointmentResource($appointment),
            ]);
        } catch (InvalidStatusTransitionException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function reschedule(RescheduleCustomerAppointmentRequest $request, Appointment $appointment): JsonResponse
    {
        abort_unless($this->recordAccess->canAccessAppointment($request->user(), $appointment), 404);

        if ($appointment->workJob()->exists()) {
            return response()->json([
                'message' => 'This appointment already has a work job. Please coordinate with SOG staff for schedule changes.',
            ], 422);
        }

        try {
            $appointment = $this->appointmentService
                ->reschedule($appointment, $request->validated(), $request->user())
                ->load(self::APPOINTMENT_RELATIONS);

            return response()->json([
                'message' => 'Appointment rescheduled.',
                'data' => new AppointmentResource($appointment),
            ]);
        } catch (InvalidStatusTransitionException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }
}
