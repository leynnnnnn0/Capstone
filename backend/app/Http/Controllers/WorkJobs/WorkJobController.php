<?php

namespace App\Http\Controllers\WorkJobs;

use App\Enums\WorkJobStatus;
use App\Http\Controllers\Concerns\AuthorizesAssignedWork;
use App\Http\Controllers\Controller;
use App\Http\Requests\WorkJobs\StoreWorkJobRequest;
use App\Http\Requests\WorkJobs\UpdateWorkJobRequest;
use App\Http\Resources\WorkJobResource;
use App\Models\Appointment;
use App\Models\WorkJob;
use App\Services\WorkJobService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Throwable;

class WorkJobController extends Controller
{
    use AuthorizesAssignedWork;

    public function __construct(
        private readonly WorkJobService $workJobService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $isWorker = $request->user()?->isStaff() && ! $request->user()->isOperationsAdmin();

        $allowedSorts = ['work_job_number', 'first_name', 'scheduled_date', 'status'];
        $sortBy = in_array($request->sort_by, $allowedSorts) ? $request->sort_by : 'scheduled_date';
        $sortDir = $request->sort_dir === 'asc' ? 'asc' : 'desc';

        $query = WorkJob::query()
            ->with([
                'workers',
                'appointment',
                'parentWorkJob',
                'backJobs',
                'quotation.quotation_items',
                'payments',
                'charges.creator',
                'charges.approver',
                'warranty.issuedBy',
                'rating.customer',
            ])
            ->when($isWorker, function ($query) use ($request) {
                $query->whereHas('workers', fn ($query) => $query->whereKey($request->user()->id));
            })
            ->when(
                $request->search,
                fn ($q) => $q->where(
                    fn ($q) => $q->where('first_name', 'like', "%{$request->search}%")
                        ->orWhere('last_name', 'like', "%{$request->search}%")
                        ->orWhere('phone_number', 'like', "%{$request->search}%")
                        ->orWhere('work_job_number', 'like', "%{$request->search}%")
                )
            )
            ->when(
                $request->status && $request->status !== 'all',
                function ($q) use ($request) {
                    if ($request->status === 'today') {
                        return $q->whereDate('scheduled_date', today('Asia/Manila'));
                    }
                    if ($request->status === 'upcoming') {
                        return $q->whereIn('status', ['confirmed', 'rescheduled'])->whereDate('scheduled_date', '>=', today('Asia/Manila'));
                    }
                    if ($request->status === 'ongoing') {
                        return $q->whereIn('status', ['confirmed', 'rescheduled', 'on_the_way', 'in_progress']);
                    }
                    if ($request->status === 'open') {
                        return $q->whereNotIn('status', ['completed', 'cancelled', 'no_show']);
                    }
                    if ($request->status === 'active') {
                        return $q->whereNotIn('status', [
                            WorkJobStatus::Pending->value,
                            WorkJobStatus::Cancelled->value,
                            WorkJobStatus::Completed->value,
                            WorkJobStatus::NoShow->value,
                        ]);
                    }

                    return $q->where('status', $request->status);
                }
            )
            ->when(
                $request->date_from,
                fn ($q) => $q->whereDate('scheduled_date', '>=', $request->date_from)
            )
            ->when(
                $request->date_to,
                fn ($q) => $q->whereDate('scheduled_date', '<=', $request->date_to)
            );

        $workJobs = (clone $query)
            ->latest()
            ->paginate($request->per_page ?? 15);

        $collection = WorkJobResource::collection($workJobs);

        $counts = [
            'active_count' => (clone $query)->whereNotIn('status', [
                WorkJobStatus::Pending->value,
                WorkJobStatus::Cancelled->value,
                WorkJobStatus::Completed->value,
                WorkJobStatus::NoShow->value,
            ])->count(),
            'completed_count' => (clone $query)->where('status', WorkJobStatus::Completed->value)->count(),
        ];

        if (! $isWorker) {
            $counts['pending_count'] = (clone $query)->where('status', WorkJobStatus::Pending->value)->count();
        }

        $collection->additional($counts);

        return $collection->response();
    }

    public function store(StoreWorkJobRequest $request): JsonResponse
    {
        $this->abortIfWorker($request, 'Staff cannot create work jobs.');

        try {
            $workJob = $this->workJobService->create($request->validated(), $request->user());

            return response()->json([
                'message' => 'Work job created successfully.',
                'data' => new WorkJobResource($workJob),
            ], 201);
        } catch (ValidationException $e) {
            throw $e;
        } catch (Throwable $e) {
            Log::error('Failed to create work job', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json([
                'message' => 'Something went wrong while creating the work job.',
            ], 500);
        }
    }

    public function update(UpdateWorkJobRequest $request, WorkJob $workJob): JsonResponse
    {
        $this->abortIfWorker($request, 'Staff cannot update work jobs.');

        try {
            $workJob = $this->workJobService->update($workJob, $request->validated(), $request->user());

            return response()->json([
                'message' => 'Work job updated successfully.',
                'data' => new WorkJobResource($workJob),
            ]);
        } catch (ValidationException $e) {
            throw $e;
        } catch (Throwable $e) {
            Log::error('Failed to update work job', [
                'work_job_id' => $workJob->id,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json([
                'message' => 'Something went wrong while updating the work job.',
            ], 500);
        }
    }

    public function show(Request $request, WorkJob $workJob): JsonResponse
    {
        $this->abortIfWorkerNotAssignedToWorkJob($request, $workJob);

        $workJob->load([
            'workers',
            'appointment.workJob',
            'parentWorkJob.workers',
            'backJobs.workers',
            'quotation.quotation_items.options',
            'quotation.quotation_items.product.product_images',
            'quotation.quotation_items.before_images',
            'quotation.quotation_items.after_images',
            'payments.payer',
            'payments.creator',
            'charges.creator',
            'charges.approver',
            'warranty.issuedBy',
            'remarks.user',
            'rating.customer',
        ]);

        return response()->json([
            'data' => new WorkJobResource($workJob),
        ]);
    }

    public function createFromAppointment(Appointment $appointment): JsonResponse
    {
        $this->abortIfWorker(request(), 'Staff cannot create work jobs.');

        try {
            $workJob = $this->workJobService->createFromAppointment($appointment, request()->user());

            return response()->json([
                'message' => 'Work job created from appointment successfully.',
                'data' => new WorkJobResource($workJob),
            ], 201);
        } catch (ValidationException $e) {
            throw $e;
        } catch (Throwable $e) {
            Log::error('Failed to create work job from appointment', [
                'appointment_id' => $appointment->id,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json([
                'message' => 'Something went wrong while creating the work job.',
            ], 500);
        }
    }
}
