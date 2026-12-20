<?php

use Carbon\Carbon;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::transaction(function () {
            DB::table('product_warranties')->update(['duration_months' => 1]);
            DB::table('products')->whereNotExists(function ($query) {
                $query->selectRaw('1')->from('product_warranties')->whereColumn('product_warranties.product_id', 'products.id');
            })->orderBy('id')->chunkById(100, function ($products) {
                foreach ($products as $product) {
                    DB::table('product_warranties')->insert([
                        'product_id' => $product->id,
                        'duration_months' => 1,
                        'is_active' => true,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
            });

            DB::table('work_job_warranties')->orderBy('id')->chunkById(100, function ($warranties) {
                foreach ($warranties as $warranty) {
                    $startsAt = Carbon::parse($warranty->starts_at);
                    $expiresAt = $startsAt->copy()->addMonthNoOverflow()->toDateString();
                    $items = json_decode($warranty->items ?? '[]', true) ?: [];
                    if ($items === []) {
                        $job = DB::table('work_jobs')->find($warranty->work_job_id);
                        $items = DB::table('quotation_items as item')
                            ->leftJoin('product_warranties as policy', 'policy.product_id', '=', 'item.product_id')
                            ->where('item.quotation_id', $job->quotation_id)
                            ->where('item.status', 'approved')
                            ->orderBy('item.id')
                            ->select('item.id as quotation_item_id', 'item.product_id', 'item.name', 'item.pieces', 'policy.is_active', 'policy.coverage', 'policy.terms')
                            ->get()->map(fn ($item) => [
                                'quotation_item_id' => $item->quotation_item_id,
                                'product_id' => $item->product_id,
                                'name' => $item->name,
                                'pieces' => $item->pieces,
                                'is_active' => $item->is_active === null ? true : (bool) $item->is_active,
                                'coverage' => $item->coverage ?? $warranty->coverage,
                                'terms' => $item->terms ?? $warranty->terms,
                            ])->all();
                    }
                    $items = array_map(function ($item) use ($startsAt, $expiresAt) {
                        $item['duration_months'] = 1;
                        $item['starts_at'] = $item['is_active'] ? $startsAt->toDateString() : null;
                        $item['expires_at'] = $item['is_active'] ? $expiresAt : null;

                        return $item;
                    }, $items);
                    DB::table('work_job_warranties')->where('id', $warranty->id)->update([
                        'duration_months' => 1,
                        'expires_at' => $expiresAt,
                        'items' => json_encode($items),
                        'status' => $warranty->status === 'voided' ? 'voided' : (now()->toDateString() > $expiresAt ? 'expired' : 'active'),
                    ]);
                }
            });
        });
    }

    public function down(): void
    {
        // Original durations cannot be inferred after this intentional data conversion.
    }
};
