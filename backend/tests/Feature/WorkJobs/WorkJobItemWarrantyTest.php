<?php

use App\Enums\WorkJobStatus;
use App\Http\Resources\WorkJobWarrantyResource;
use App\Models\Product;
use App\Models\Quotation;
use App\Models\QuotationItem;
use App\Models\WorkJob;
use App\Models\WorkJobWarranty;
use App\Services\ProductService;
use App\Services\WorkJobWarrantyService;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('snapshots item policies with a one month fallback and preserves custom durations', function () {
    $this->travelTo(now()->setDate(2026, 1, 31)->startOfDay());
    $quotation = Quotation::factory()->create();
    $job = WorkJob::factory()->create(['quotation_id' => $quotation->id, 'status' => WorkJobStatus::Completed]);
    $door = Product::factory()->create();
    $cabinet = Product::factory()->create();
    $cabinet->product_warranty()->create(['duration_months' => 6, 'is_active' => true, 'coverage' => 'Cabinet hardware']);
    $inactive = Product::factory()->create();
    $inactive->product_warranty()->create(['duration_months' => 2, 'is_active' => false]);
    foreach ([$door, $cabinet, $inactive] as $product) {
        QuotationItem::factory()->approved()->create(['quotation_id' => $quotation->id, 'product_id' => $product->id]);
    }
    QuotationItem::factory()->rejected()->create(['quotation_id' => $quotation->id]);
    $service = app(WorkJobWarrantyService::class);
    $warranty = $service->issueForCompletedWorkJob($job);
    expect($warranty->items)->toHaveCount(3)
        ->and($warranty->items[0]['duration_months'])->toBe(1)
        ->and($warranty->items[0]['expires_at'])->toBe('2026-02-28')
        ->and($warranty->items[1]['duration_months'])->toBe(6)
        ->and($warranty->items[1]['coverage'])->toBe('Cabinet hardware')
        ->and($warranty->items[2]['is_active'])->toBeFalse()
        ->and($warranty->items[2]['expires_at'])->toBeNull();
    $cabinet->product_warranty()->update(['duration_months' => 12]);
    expect($service->issueForCompletedWorkJob($job)->items[1]['duration_months'])->toBe(6);
    $this->travel(8)->months();
    $data = (new WorkJobWarrantyResource($warranty))->resolve();
    expect($data['items'][0]['status'])->toBe('expired');
    $this->travelBack();
});

it('creates products with one month by default and accepts a custom warranty', function () {
    $service = app(ProductService::class);
    $data = ['name' => 'Glass door', 'description' => 'Door', 'unit' => 'piece', 'price_per_unit' => 1000];
    $default = $service->create($data);
    $custom = $service->create([...$data, 'name' => 'Cabinet', 'warranty' => ['duration_months' => 6]]);
    expect($default->product_warranty->duration_months)->toBe(1)
        ->and($custom->product_warranty->duration_months)->toBe(6);
});

it('converts existing policies and legacy warranties without restarting coverage', function () {
    $quotation = Quotation::factory()->create();
    $job = WorkJob::factory()->create(['quotation_id' => $quotation->id, 'status' => WorkJobStatus::Completed]);
    $product = Product::factory()->create();
    $product->product_warranty()->create(['duration_months' => 12, 'is_active' => true]);
    QuotationItem::factory()->approved()->create(['quotation_id' => $quotation->id, 'product_id' => $product->id, 'name' => 'Glass door']);
    $warranty = WorkJobWarranty::create([
        'work_job_id' => $job->id, 'starts_at' => '2025-01-31', 'expires_at' => '2026-01-31',
        'duration_months' => 12, 'status' => 'active',
    ]);
    $migration = require database_path('migrations/2026_12_18_010000_update_existing_warranties_to_one_month.php');
    $migration->up();
    $warranty->refresh();
    expect($product->product_warranty()->first()->duration_months)->toBe(1)
        ->and($warranty->starts_at->toDateString())->toBe('2025-01-31')
        ->and($warranty->expires_at->toDateString())->toBe('2025-02-28')
        ->and($warranty->status->value)->toBe('expired')
        ->and($warranty->items[0]['name'])->toBe('Glass door')
        ->and($warranty->items[0]['duration_months'])->toBe(1)
        ->and($warranty->items[0]['expires_at'])->toBe('2025-02-28');
});
