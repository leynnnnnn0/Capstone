<?php

namespace App\Listeners;

use App\Events\PaymentRecorded;
use App\Mail\PaymentReceiptMail;
use App\Models\Payment;
use Illuminate\Contracts\Queue\ShouldQueueAfterCommit;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use RuntimeException;

class SendPaymentReceipt implements ShouldQueueAfterCommit
{
    public int $tries = 4;
    public array $backoff = [30, 120, 600];

    public function handle(PaymentRecorded $event): void
    {
        Cache::lock("payment-receipt:{$event->payment->id}", 180)->block(5, function () use ($event) {
            $payment = Payment::findOrFail($event->payment->id);
            if (! $payment->capturedForRevenue() || isset($payment->metadata['receipt_sent_at'])) {
                return;
            }

            $job = $payment->workJob;
            $recipient = collect([
                $job->email,
                $job->customer?->email,
                $job->appointment?->email,
                $payment->payer?->email,
                $payment->provider_payer_email,
            ])->map(fn ($email) => trim((string) $email))
                ->first(fn ($email) => filter_var($email, FILTER_VALIDATE_EMAIL));

            if (! $recipient) {
                Log::warning('Payment receipt has no valid customer email.', ['payment_id' => $payment->id]);
                return;
            }

            $sent = Mail::to($recipient)->send(new PaymentReceiptMail($payment, $job));
            if ($sent === null) {
                throw new RuntimeException('Payment receipt delivery was cancelled.');
            }

            $payment->updateQuietly(['metadata' => [
                ...($payment->metadata ?? []),
                'receipt_sent_at' => now()->toISOString(),
            ]]);
        });
    }
}
