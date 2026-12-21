<?php

use App\Enums\AppointmentStatus;
use App\Models\Appointment;
use App\Models\Quotation;
use App\Models\QuotationItem;
use Illuminate\Support\Carbon;

uses(Tests\TestCase::class);

it('removes generated AR dimensions while preserving other notes', function () {
    expect(QuotationItem::withoutArEstimate(
        'AR measurement estimate. Segments: 125cm + 90.5cm. Height: 130cm. Use black frames.'
    ))->toBe('Use black frames.');
    expect(QuotationItem::withoutArEstimate('AR measurement estimate. Segments: 90cm. Height: 210cm.'))->toBeNull();
    expect(QuotationItem::withoutArEstimate('Use black frames.'))->toBe('Use black frames.');
});

it('shows the initial estimate and hides it after completion or quotation changes', function () {
    $quotation = new Quotation();
    $quotation->created_at = Carbon::parse('2026-12-21 10:00:00');
    $quotation->updated_at = $quotation->created_at;
    $appointment = new Appointment(['status' => AppointmentStatus::Confirmed]);
    $quotation->setRelation('appointment', $appointment);
    $item = new QuotationItem(['notes' => 'AR measurement estimate. Segments: 90cm. Height: 210cm. Use black frames.']);
    $item->setRelation('quotation', $quotation);

    expect($item->displayNotes())->toContain('AR measurement estimate.');
    $appointment->status = AppointmentStatus::Completed;
    expect($item->displayNotes())->toBe('Use black frames.');
    $appointment->status = AppointmentStatus::Confirmed;
    $quotation->updated_at = $quotation->created_at->copy()->addMinute();
    expect($item->displayNotes())->toBe('Use black frames.');
    expect($item->notes)->toContain('AR measurement estimate.');
});
