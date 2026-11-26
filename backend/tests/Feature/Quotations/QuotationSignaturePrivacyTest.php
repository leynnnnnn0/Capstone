<?php

use App\Events\QuotationSigned;
use App\Models\Quotation;
use App\Models\QuotationItem;
use App\Services\QuotationSignatureService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

it('stores a signature and embeds it in the signed quotation PDF view', function () {
    Storage::fake('public');
    Event::fake([QuotationSigned::class]);
    $quotation = Quotation::factory()->noDiscount()->create();
    QuotationItem::factory()->approved()->create(['quotation_id' => $quotation->id]);
    $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=');
    $signed = app(QuotationSignatureService::class)->sign($quotation, [
        'signer_name' => 'Test Customer', 'signature' => 'data:image/png;base64,'.base64_encode($png),
    ], Request::create('/'));
    Storage::disk('public')->assertExists($signed->customer_signature_path);
    $items = $signed->quotation_items;
    $html = view('pdf.quotation', [
        'quotation' => $signed, 'appointment' => $signed->appointment, 'items' => $items,
        'subtotal' => $items->sum('total_amount'), 'discount' => 0, 'total' => $items->sum('total_amount'),
    ])->render();
    expect($html)->toContain('data:image/png;base64,'.base64_encode($png));
});

it('rejects an invalid signature image', function () {
    $quotation = Quotation::factory()->create();
    QuotationItem::factory()->approved()->create(['quotation_id' => $quotation->id]);
    app(QuotationSignatureService::class)->sign($quotation, [
        'signer_name' => 'Test Customer', 'signature' => 'data:image/png;base64,'.base64_encode('invalid'),
    ], Request::create('/'));
})->throws(\Symfony\Component\HttpKernel\Exception\HttpException::class);
