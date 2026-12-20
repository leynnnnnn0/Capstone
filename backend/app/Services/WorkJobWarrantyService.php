<?php

namespace App\Services;

use App\Enums\WorkJobStatus;
use App\Enums\WorkJobWarrantyStatus;
use App\Models\User;
use App\Models\WorkJob;
use App\Models\WorkJobWarranty;
use Carbon\CarbonInterface;

class WorkJobWarrantyService
{
    private const DEFAULT_DURATION_MONTHS = 1;

    private const DEFAULT_COVERAGE = 'Covers workmanship concerns found after installation or service completion.';

    private const DEFAULT_TERMS = 'Warranty claims are subject to SOG Glass & Aluminum inspection and do not cover misuse, accidental damage, or third-party alterations.';

    public function issueForCompletedWorkJob(WorkJob $workJob, ?User $actor = null): ?WorkJobWarranty
    {
        if ($workJob->status !== WorkJobStatus::Completed || $workJob->parent_work_job_id !== null) {
            return null;
        }

        $existingWarranty = $workJob->warranty()->first();

        if ($existingWarranty) {
            return $existingWarranty->load('issuedBy');
        }

        $startsAt = now()->startOfDay();
        $items = $this->snapshotItems($workJob, $startsAt);
        $duration = collect($items)->where('is_active', true)->max('duration_months') ?? self::DEFAULT_DURATION_MONTHS;

        return WorkJobWarranty::create([
            'work_job_id' => $workJob->id,
            'user_id' => $workJob->user_id,
            'issued_by' => $actor?->id,
            'starts_at' => $startsAt->toDateString(),
            'expires_at' => $startsAt->copy()->addMonthsNoOverflow($duration)->toDateString(),
            'duration_months' => $duration,
            'status' => WorkJobWarrantyStatus::Active,
            'items' => $items,
            'coverage' => self::DEFAULT_COVERAGE,
            'terms' => self::DEFAULT_TERMS,
        ])->load('issuedBy');
    }

    private function snapshotItems(WorkJob $workJob, CarbonInterface $startsAt): array
    {
        $quotation = $workJob->quotation()->with('quotation_items.product.product_warranty')->first();

        return collect($quotation?->quotation_items ?? [])
            ->where('status', 'approved')
            ->map(function ($item) use ($startsAt) {
                $policy = $item->product?->product_warranty;
                $active = $policy ? (bool) $policy->is_active : true;
                $duration = $policy?->duration_months ?? self::DEFAULT_DURATION_MONTHS;

                return [
                    'quotation_item_id' => $item->id,
                    'product_id' => $item->product_id,
                    'name' => $item->name,
                    'pieces' => $item->pieces,
                    'is_active' => $active,
                    'duration_months' => $duration,
                    'starts_at' => $active ? $startsAt->toDateString() : null,
                    'expires_at' => $active ? $startsAt->copy()->addMonthsNoOverflow($duration)->toDateString() : null,
                    'coverage' => $policy?->coverage ?? self::DEFAULT_COVERAGE,
                    'terms' => $policy?->terms ?? self::DEFAULT_TERMS,
                ];
            })->values()->all();
    }
}
