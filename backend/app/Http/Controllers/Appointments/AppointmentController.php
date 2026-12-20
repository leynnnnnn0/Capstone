<?php

namespace App\Http\Controllers\Appointments;

use App\Enums\AppointmentStatus;
use App\Exceptions\SlotFullException;
use App\Http\Controllers\Concerns\AuthorizesAssignedWork;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreAppointmentRequest;
use App\Http\Requests\UpdateAppointmentRequest;
use App\Http\Resources\AppointmentResource;
use App\Models\Appointment;
use App\Services\AppointmentService;
use App\Services\Customer\CustomerAccountResolver;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Throwable;

class AppointmentController extends Controller
{
    use AuthorizesAssignedWork;

    private const RELATIONS = [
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
        private readonly CustomerAccountResolver $customerAccountResolver
    ) {}

    public function index(Request $request): JsonResponse
    {
        $isWorker = $request->user()?->isStaff() && ! $request->user()->isOperationsAdmin();

        $query = Appointment::query()
            ->with(self::RELATIONS)
            ->when($isWorker, function ($query) use ($request) {
                $query->whereHas('workers', fn ($query) => $query->whereKey($request->user()->id));
            })
            ->when($request->filled('search'), function ($query) use ($request) {
                $search = $request->string('search')->toString();
                $query->where(function ($query) use ($search) {
                    $query
                        ->where('appointment_number', 'like', "%{$search}%")
                        ->orWhere('first_name', 'like', "%{$search}%")
                        ->orWhere('last_name', 'like', "%{$search}%")
                        ->orWhere('phone_number', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->when($request->filled('status') && $request->status !== 'all', function ($query) use ($request) {
                if ($request->status === 'today') {
                    return $query->whereDate('appointment_date', today('Asia/Manila'));
                }
                if ($request->status === 'upcoming') {
                    return $query->where('status', 'confirmed')->whereDate('appointment_date', '>=', today('Asia/Manila'));
                }
                if ($request->status === 'ongoing') {
                    return $query->whereIn('status', ['confirmed', 'rescheduled', 'on_the_way', 'in_progress']);
                }
                if ($request->status === 'open') {
                    return $query->whereNotIn('status', ['completed', 'cancelled', 'no_show']);
                }
                if ($request->status === 'missed') {
                    return $query->whereIn('status', ['no_show', 'cancelled']);
                }
                if ($request->status === 'active') {
                    return $query->whereNotIn('status', [
                        AppointmentStatus::Pending->value,
                        AppointmentStatus::Cancelled->value,
                        AppointmentStatus::Completed->value,
                        AppointmentStatus::NoShow->value,
                    ]);
                }

                return $query->where('status', $request->status);
            })
            ->when($request->filled('service_type') && $request->service_type !== 'all', fn ($query) => $query->where('service_type', $request->service_type))
            ->when($request->filled('date_from'), fn ($query) => $query->whereDate('preferred_date', '>=', $request->date_from))
            ->when($request->filled('date_to'), fn ($query) => $query->whereDate('preferred_date', '<=', $request->date_to));

        $sortBy = in_array($request->input('sort_by'), ['appointment_number', 'first_name', 'preferred_date', 'preferred_time', 'status', 'created_at'], true)
            ? $request->input('sort_by')
            : 'created_at';
        $sortDir = $request->input('sort_dir') === 'asc' ? 'asc' : 'desc';

        $appointments = (clone $query)
            ->orderBy($sortBy, $sortDir)
            ->paginate((int) $request->input('per_page', 10))
            ->withQueryString();

        $collection = AppointmentResource::collection($appointments);

        $counts = [
            'active_count' => (clone $query)->whereNotIn('status', [
                AppointmentStatus::Pending->value,
                AppointmentStatus::Cancelled->value,
                AppointmentStatus::Completed->value,
                AppointmentStatus::NoShow->value,
            ])->count(),
            'completed_count' => (clone $query)->where('status', AppointmentStatus::Completed->value)->count(),
        ];

        if (! $isWorker) {
            $counts['pending_count'] = (clone $query)->where('status', AppointmentStatus::Pending->value)->count();
        }

        $collection->additional($counts);

        return $collection->response();
    }

    public function show(Request $request, Appointment $appointment): JsonResponse
    {
        $this->abortIfWorkerNotAssignedToAppointment($request, $appointment);

        $appointment->load(self::RELATIONS);

        return response()->json([
            'data' => new AppointmentResource($appointment),
        ]);
    }

    public function store(StoreAppointmentRequest $request): JsonResponse
    {
        $this->abortIfWorker($request, 'Staff cannot create appointments.');

        try {
            $payload = $request->validated();
            $actor = $request->user();

            if (! $actor || $actor->isCustomer()) {
                $payload['status'] = AppointmentStatus::Pending->value;
                unset($payload['worker_ids']);
            }

            if (! $actor || $actor->isCustomer() || empty($payload['user_id'])) {
                $payload['user_id'] = $this->customerAccountResolver
                    ->resolveForBooking($payload, $actor)
                    ->id;
            }

            $appointment = $this->appointmentService->create($payload, $actor);

            $appointment->load(self::RELATIONS);

            return response()->json([
                'message' => 'Appointment successfully created.',
                'data' => new AppointmentResource($appointment),
            ], 201);
        } catch (SlotFullException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        } catch (ValidationException $e) {
            throw $e;
        } catch (Throwable $e) {
            Log::error('Failed to create appointment', [
                'error' => $e->getMessage(),
                'user_id' => $request->input('user_id'),
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json([
                'message' => $e->getMessage(),
            ], 500);
        }
    }

    public function update(UpdateAppointmentRequest $request, Appointment $appointment): JsonResponse
    {
        $this->abortIfWorker($request, 'Staff cannot edit appointment details.');

        try {
            $appointment = $this->appointmentService->update($appointment, $request->validated(), $request->user());

            $appointment->load(self::RELATIONS);

            return response()->json([
                'message' => 'Appointment successfully updated.',
                'data' => new AppointmentResource($appointment),
            ]);
        } catch (Throwable $e) {
            Log::error('Failed to update appointment', [
                'appointment_id' => $appointment->id,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json([
                'message' => $e->getMessage(),
            ], 500);
        }
    }
}
