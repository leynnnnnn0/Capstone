<?php

namespace App\Mail\BackJobs;

use App\Models\WorkJob;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class BackJobCreatedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public readonly WorkJob $backJob) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Back Job {$this->backJob->work_job_number} has been scheduled");
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.back-jobs.created',
            with: [
                'backJobUrl' => rtrim(config('app.frontend_url'), '/').'/account/work-jobs/'.$this->backJob->id,
            ],
        );
    }
}
