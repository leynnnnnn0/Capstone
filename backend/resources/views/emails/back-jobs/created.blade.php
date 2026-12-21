<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Back job scheduled</title>
</head>
<body style="margin:0;padding:32px 16px;background:#f2f5f8;font-family:Arial,Helvetica,sans-serif;color:#203047;">
    <div style="max-width:600px;margin:0 auto;">
        <div style="padding:0 8px 20px;color:#19324f;font-size:18px;font-weight:700;">SOG Glass &amp; Aluminum</div>
        <div style="background:#fff;border:1px solid #e3eaf0;border-radius:18px;overflow:hidden;">
            <div style="background:#19324f;padding:28px 32px;color:#fff;">
                <h1 style="margin:0;font-size:27px;line-height:1.3;">Your back job is scheduled</h1>
            </div>
            <div style="padding:28px 32px;">
                <p style="margin:0 0 16px;line-height:1.6;">Hi {{ $backJob->first_name }},</p>
                <p style="margin:0 0 22px;line-height:1.6;">We have created and scheduled your back job. You can review the details and follow its progress in your customer account.</p>
                <div style="margin-bottom:24px;padding:18px;background:#f4f7fa;border-radius:12px;">
                    <p style="margin:0 0 10px;"><strong>Reference</strong> {{ $backJob->work_job_number }}</p>
                    @if($backJob->parentWorkJob)
                        <p style="margin:0 0 10px;"><strong>Original work job</strong> {{ $backJob->parentWorkJob->work_job_number }}</p>
                    @endif
                    @if($backJob->scheduled_date)
                        <p style="margin:0 0 10px;"><strong>Date</strong> {{ \Carbon\Carbon::parse($backJob->scheduled_date)->format('F j, Y') }}</p>
                    @endif
                    @if($backJob->scheduled_time_from && $backJob->scheduled_time_until)
                        <p style="margin:0 0 10px;"><strong>Time</strong> {{ \Carbon\Carbon::parse($backJob->scheduled_time_from)->format('g:i A') }}–{{ \Carbon\Carbon::parse($backJob->scheduled_time_until)->format('g:i A') }}</p>
                    @endif
                    @if($backJob->address)
                        <p style="margin:0;line-height:1.5;"><strong>Location</strong> {{ $backJob->address }}</p>
                    @endif
                </div>
                <a href="{{ $backJobUrl }}" style="display:inline-block;padding:15px 24px;background:#19324f;border-radius:9px;color:#fff;text-decoration:none;font-weight:700;">View back job</a>
                <p style="margin:20px 0 0;color:#66798b;font-size:13px;line-height:1.6;">Please contact our team if you need to change the schedule or have any questions.</p>
            </div>
        </div>
    </div>
</body>
</html>
