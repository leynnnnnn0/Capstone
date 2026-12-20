<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Http\Resources\WorkJobResource;
use App\Models\WorkJob;
use App\Services\Customer\CustomerRecordAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CustomerWorkJobController extends Controller
{
    private const WORK_JOB_RELATIONS = [
        'workers',
        'remarks.user',
        'appointment.workers',
        'appointment.workJob',
        'appointment.remarks.user',
        'parentWorkJob.workers',
        'backJobs.workers',
        'appointment.quotation.quotation_items.options',
        'appointment.quotation.quotation_items.product.product_images',
        'appointment.quotation.quotation_items.before_images',
        'appointment.quotation.quotation_items.after_images',
        'quotation.quotation_items.options',
        'quotation.quotation_items.product.product_images',
        'quotation.quotation_items.before_images',
        'quotation.quotation_items.after_images',
        'payments.payer',
        'payments.creator',
        'charges.creator',
        'charges.approver',
        'warranty.issuedBy',
        'rating.customer',
    ];

    public function __construct(private readonly CustomerRecordAccess $recordAccess) {}

    public function index(Request $request): JsonResponse
    {
        $workJobs = $this->recordAccess
            ->workJobsFor($request->user())
            ->with(self::WORK_JOB_RELATIONS)
            ->when($request->query('status') === 'active', fn ($query) => $query->whereNotIn('status', ['cancelled', 'completed']))
            ->latest()
            ->paginate((int) $request->input('per_page', 10))
            ->withQueryString();

        return response()->json(WorkJobResource::collection($workJobs)->response()->getData(true));
    }

    public function approveQuotation(Request $request, WorkJob $workJob): JsonResponse
    {
        abort_unless($this->recordAccess->canAccessWorkJob($request->user(), $workJob), 404);
        $validated = $request->validate([
            'item_ids' => ['required', 'array', 'min:1'],
            'item_ids.*' => ['required', 'integer', 'distinct'],
        ]);
        DB::transaction(function () use ($request, $workJob, $validated) {
            $workJob = WorkJob::query()->lockForUpdate()->findOrFail($workJob->id);
            abort_unless($this->recordAccess->canAccessWorkJob($request->user(), $workJob), 404);
            abort_if(in_array($workJob->status->value, ['cancelled', 'no_show', 'completed'], true), 422, 'This work job is no longer open for quotation approval.');
            if ($workJob->appointment) {
                abort_unless($workJob->appointment->status === \App\Enums\AppointmentStatus::Completed, 422, 'Quotation approval is available after inspection.');
            }
            $quotation = $workJob->quotation()->lockForUpdate()->first()
                ?? $workJob->appointment?->quotation()->lockForUpdate()->first();
            abort_unless($quotation, 404);
            app(\App\Services\Customer\CustomerQuotationApproval::class)->approve($quotation, $request->user(), $validated);
        });
        return $this->show($request, $workJob);
    }

    public function show(Request $request, WorkJob $workJob): JsonResponse
    {
        abort_unless($this->recordAccess->canAccessWorkJob($request->user(), $workJob), 404);

        $workJob->load(self::WORK_JOB_RELATIONS);

        return response()->json(['data' => new WorkJobResource($workJob)]);
    }
}
