<?php

namespace App\Mail;

use App\Models\Payment;
use App\Models\WorkJob;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class PaymentReceiptMail extends Mailable
{
    public function __construct(
        public readonly Payment $payment,
        public readonly WorkJob $workJob,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "SOG Glass & Aluminum | Payment receipt {$this->payment->payment_number}");
    }

    public function content(): Content
    {
        return new Content(view: 'emails.payment-receipt', with: [
            'paidAt' => ($this->payment->paid_at ?? $this->payment->created_at)
                ->copy()->setTimezone('Asia/Manila')->format('M j, Y · g:i A'),
        ]);
    }
}
