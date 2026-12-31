<?php

namespace App\Services\Payments;

use App\Models\Payment;
use App\Models\PaymentRefund;
use Illuminate\Validation\ValidationException;

class RefundPolicy
{
    public function percentage(): float
    {
        $value = config('payments.refund_percentage', 100);
        if (! is_numeric($value) || ! is_finite((float) $value) || $value < 0 || $value > 100) {
            throw ValidationException::withMessages([
                'refund_percentage' => 'REFUND_PERCENTAGE must be a number between 0 and 100.',
            ]);
        }

        return (float) $value;
    }

    public function amount(Payment $payment): float
    {
        if (! $payment->capturedForRevenue()) {
            return 0;
        }

        $refunds = $payment->relationLoaded('refunds') ? $payment->refunds : $payment->refunds()->get();
        // Wait for an in-flight provider refund before allowing another attempt.
        if ($refunds->contains('status', PaymentRefund::STATUS_PENDING)) {
            return 0;
        }

        $capCents = (int) round((float) $payment->amount * $this->percentage());
        $refundedCents = (int) round($payment->refundedAmount() * 100);

        return max($capCents - $refundedCents, 0) / 100;
    }
}
