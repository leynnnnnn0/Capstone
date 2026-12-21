<?php

namespace App\Mail\WorkJobs;

use App\Models\WorkJob;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class WorkJobCreatedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public readonly WorkJob $workJob) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Work Job {$this->workJob->work_job_number} has been scheduled");
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.work-jobs.created',
            with: [
                'workJobUrl' => rtrim(config('app.frontend_url'), '/').'/account/work-jobs/'.$this->workJob->id,
            ],
        );
    }
}
