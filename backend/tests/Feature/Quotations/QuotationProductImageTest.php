<?php

use App\Models\Product;
use App\Models\ProductImage;
use App\Models\Quotation;
use App\Models\QuotationItem;
use App\Models\User;
use App\Models\WorkJob;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;

uses(RefreshDatabase::class);

it('includes product images in quotation and work job details', function () {
    $this->seed(RoleAndPermissionSeeder::class);
    $owner = User::factory()->create(['role' => 'owner']);
    $owner->assignRole('owner');
    Sanctum::actingAs($owner);

    $product = Product::factory()->create();
    ProductImage::factory()->create(['product_id' => $product->id, 'image_path' => 'products/window.jpg']);
    $quotation = Quotation::factory()->create();
    QuotationItem::factory()->create(['quotation_id' => $quotation->id, 'product_id' => $product->id]);
    $workJob = WorkJob::factory()->create(['quotation_id' => $quotation->id]);

    $this->getJson("/api/v1/quotations/{$quotation->id}")
        ->assertOk()->assertJsonPath('data.items.0.product.images.0.image_url', Illuminate\Support\Facades\Storage::disk('public')->url('products/window.jpg'));
    $this->getJson("/api/v1/work-jobs/{$workJob->id}")
        ->assertOk()->assertJsonPath('data.quotation.items.0.product.images.0.image_url', Illuminate\Support\Facades\Storage::disk('public')->url('products/window.jpg'));
});
