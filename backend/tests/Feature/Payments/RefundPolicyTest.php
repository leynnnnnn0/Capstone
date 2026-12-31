<?php

use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\PaymentType;
use App\Events\PaymentRefunded;
use App\Models\Payment;
use App\Models\PaymentRefund;
use App\Models\User;
use App\Models\WorkJob;
use App\Services\Payments\PayPalClient;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(RoleAndPermissionSeeder::class);
    $this->owner = User::factory()->create(['role' => 'owner']);
    $this->owner->assignRole('owner');
    $this->payment = Payment::create([
        'work_job_id' => WorkJob::factory()->create()->id,
        'created_by' => $this->owner->id,
        'type' => PaymentType::FullPayment,
        'method' => PaymentMethod::Cash,
        'status' => PaymentStatus::Paid,
        'amount' => 1000,
        'currency' => 'PHP',
        'paid_at' => now(),
    ]);
    config(['payments.refund_percentage' => 40]);
    Event::fake([PaymentRefunded::class]);
});

it('calculates the fixed amount on the server and prevents a second refund', function () {
    $this->actingAs($this->owner)
        ->getJson('/api/v1/payments')
        ->assertOk()
        ->assertJsonPath('data.0.refund_percentage', 40)
        ->assertJsonPath('data.0.refundable_amount', 400);

    $this->postJson("/api/v1/payments/{$this->payment->id}/refund", [
        'method' => 'cash', 'reason' => 'Customer cancelled.',
    ])->assertOk()
        ->assertJsonPath('data.refunded_amount', 400)
        ->assertJsonPath('data.net_amount', 600)
        ->assertJsonPath('data.refundable_amount', 0)
        ->assertJsonPath('data.can_refund', false);

    $this->postJson("/api/v1/payments/{$this->payment->id}/refund", [
        'method' => 'cash', 'reason' => 'Second attempt.',
    ])->assertUnprocessable();
    expect($this->payment->refunds()->count())->toBe(1);
    Event::assertDispatchedTimes(PaymentRefunded::class, 1);
});

it('rejects custom amounts both below and above the fixed amount', function (float $amount) {
    $this->actingAs($this->owner)
        ->postJson("/api/v1/payments/{$this->payment->id}/refund", [
            'amount' => $amount, 'method' => 'cash', 'reason' => 'Customer cancelled.',
        ])->assertUnprocessable()->assertJsonValidationErrors('amount');
    expect($this->payment->refunds()->count())->toBe(0);
})->with([100.0, 1000.0]);

it('deducts earlier refunds from the policy allowance', function () {
    $this->payment->refunds()->create([
        'work_job_id' => $this->payment->work_job_id,
        'amount' => 150, 'currency' => 'PHP', 'method' => 'cash',
        'status' => PaymentRefund::STATUS_COMPLETED,
        'created_by' => $this->owner->id,
    ]);
    $this->actingAs($this->owner)
        ->postJson("/api/v1/payments/{$this->payment->id}/refund", [
            'amount' => 250, 'method' => 'cash', 'reason' => 'Remaining policy refund.',
        ])->assertOk()->assertJsonPath('data.refunded_amount', 400);
});

it('allows custom partial refunds at 100 percent up to the remaining balance', function () {
    config(['payments.refund_percentage' => 100]);
    $this->actingAs($this->owner)
        ->postJson("/api/v1/payments/{$this->payment->id}/refund", [
            'amount' => 300, 'method' => 'cash', 'reason' => 'Partial refund.',
        ])->assertOk()
        ->assertJsonPath('data.refunded_amount', 300)
        ->assertJsonPath('data.refundable_amount', 700)
        ->assertJsonPath('data.can_refund', true);

    $this->postJson("/api/v1/payments/{$this->payment->id}/refund", [
        'amount' => 701, 'method' => 'cash', 'reason' => 'Exceeds remainder.',
    ])->assertUnprocessable()->assertJsonValidationErrors('amount');

    $this->postJson("/api/v1/payments/{$this->payment->id}/refund", [
        'amount' => 700, 'method' => 'cash', 'reason' => 'Refund remainder.',
    ])->assertOk()
        ->assertJsonPath('data.refunded_amount', 1000)
        ->assertJsonPath('data.refundable_amount', 0)
        ->assertJsonPath('data.status', 'refunded');
    expect($this->payment->refunds()->count())->toBe(2);
});

it('requires a positive custom amount at 100 percent', function (array $data) {
    config(['payments.refund_percentage' => 100]);
    $this->actingAs($this->owner)
        ->postJson("/api/v1/payments/{$this->payment->id}/refund", [
            ...$data, 'method' => 'cash', 'reason' => 'Customer cancelled.',
        ])->assertUnprocessable()->assertJsonValidationErrors('amount');
    expect($this->payment->refunds()->count())->toBe(0);
})->with([[[]], [['amount' => 0]], [['amount' => -10]]]);

it('passes custom amounts to PayPal at 100 percent', function () {
    config(['payments.refund_percentage' => 100]);
    $this->payment->update(['method' => PaymentMethod::PayPal, 'provider_capture_id' => 'TEST-CAPTURE']);
    $this->mock(PayPalClient::class, function ($mock) {
        $mock->shouldReceive('configured')->andReturn(true);
        $mock->shouldReceive('refundCapture')->once()
            ->withArgs(fn (Payment $payment, PaymentRefund $refund) =>
                $payment->id === $this->payment->id && (float) $refund->amount === 250.0
            )->andReturn(['id' => 'TEST-REFUND']);
    });
    $this->actingAs($this->owner)
        ->postJson("/api/v1/payments/{$this->payment->id}/refund", [
            'amount' => 250, 'method' => 'paypal', 'reason' => 'Partial refund.',
        ])->assertOk()->assertJsonPath('data.refunded_amount', 250);
});

it('supports full refunds, rounding, and disabling refunds', function (float $percentage, float $paymentAmount, float $expected) {
    config(['payments.refund_percentage' => $percentage]);
    $this->payment->update(['amount' => $paymentAmount]);
    expect($this->payment->refundableAmount())->toEqual($expected);
})->with([[100.0, 1000.0, 1000.0], [33.33, 100.01, 33.33], [0.0, 1000.0, 0.0]]);

it('blocks duplicate refunds while a provider refund is pending', function () {
    $this->payment->refunds()->create([
        'work_job_id' => $this->payment->work_job_id,
        'amount' => 400, 'currency' => 'PHP', 'method' => 'paypal',
        'status' => PaymentRefund::STATUS_PENDING, 'created_by' => $this->owner->id,
    ]);
    expect($this->payment->refundableAmount())->toEqual(0);
    $this->actingAs($this->owner)
        ->postJson("/api/v1/payments/{$this->payment->id}/refund", [
            'reason' => 'Retry.', 'method' => 'cash',
        ])->assertUnprocessable();
});

it('uses the policy amount for PayPal refunds', function () {
    $this->payment->update(['method' => PaymentMethod::PayPal, 'provider_capture_id' => 'TEST-CAPTURE']);
    $this->mock(PayPalClient::class, function ($mock) {
        $mock->shouldReceive('configured')->andReturn(true);
        $mock->shouldReceive('refundCapture')->once()
            ->withArgs(fn (Payment $payment, PaymentRefund $refund) =>
                $payment->id === $this->payment->id && (float) $refund->amount === 400.0
            )->andReturn(['id' => 'TEST-REFUND']);
    });
    $this->actingAs($this->owner)
        ->postJson("/api/v1/payments/{$this->payment->id}/refund", [
            'method' => 'paypal', 'reason' => 'Customer cancelled.',
        ])->assertOk()->assertJsonPath('data.refunded_amount', 400);
});

it('rejects invalid percentages instead of issuing an unexpected refund', function (string $percentage) {
    config(['payments.refund_percentage' => $percentage]);
    $this->actingAs($this->owner)
        ->postJson("/api/v1/payments/{$this->payment->id}/refund", [
            'reason' => 'Customer cancelled.', 'method' => 'cash',
        ])->assertUnprocessable()->assertJsonValidationErrors('refund_percentage');
    expect($this->payment->refunds()->count())->toBe(0);
})->with(['-1', '101', 'invalid']);
