<?php

namespace App\Services\Customer;

use App\Events\QuotationChanged;
use App\Events\QuotationSignatureInvalidated;
use App\Models\Quotation;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class CustomerQuotationApproval
{
    // The caller must authorize the record and hold its lock in a transaction.
    public function approve(Quotation $quotation, User $customer, array $validated): void
    {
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
    }
}
