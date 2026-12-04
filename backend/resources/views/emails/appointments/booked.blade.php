<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Verify your appointment</title>
</head>
<body style="margin:0;padding:32px 16px;background:#f2f5f8;font-family:Arial,Helvetica,sans-serif;color:#203047;">
    <div style="max-width:600px;margin:0 auto;">
        <div style="padding:0 8px 20px;color:#19324f;font-size:18px;font-weight:700;letter-spacing:.02em;">SOG Glass &amp; Aluminum</div>
        <div style="background:#ffffff;border:1px solid #e3eaf0;border-radius:18px;overflow:hidden;">
            <div style="background:#19324f;padding:28px 32px;color:#ffffff;">
                <div style="font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#b9d4eb;">Appointment request</div>
                <h1 style="margin:10px 0 0;font-size:27px;line-height:1.3;font-weight:700;">One step to confirm your visit</h1>
            </div>
            <div style="padding:28px 32px;">
                <p style="margin:0 0 16px;line-height:1.6;">Hi {{ $appointment->first_name }},</p>
                <p style="margin:0 0 22px;line-height:1.6;">We received your appointment request. Please verify this email address to confirm your appointment.</p>
                <div style="margin:0 0 24px;padding:18px;background:#f4f7fa;border-radius:12px;">
                    <div style="font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#687b8e;">Appointment details</div>
                    <p style="margin:14px 0 7px;line-height:1.5;"><strong>Reference:</strong> {{ $appointment->appointment_number }}</p>
                    <p style="margin:0 0 7px;line-height:1.5;"><strong>Date:</strong> {{ \Carbon\Carbon::parse($appointment->appointment_date ?? $appointment->preferred_date)->format('F j, Y') }}</p>
                    <p style="margin:0 0 7px;line-height:1.5;"><strong>Time:</strong>
                        @if ($appointment->appointment_time_from && $appointment->appointment_time_until)
                            {{ \Carbon\Carbon::parse($appointment->appointment_time_from)->format('g:i A') }}–{{ \Carbon\Carbon::parse($appointment->appointment_time_until)->format('g:i A') }}
                        @else
                            {{ ucfirst($appointment->preferred_time) }}
                        @endif
                    </p>
                    <p style="margin:0;line-height:1.5;"><strong>Service:</strong> {{ ucfirst($appointment->service_type) }}</p>
                </div>
                <a href="{{ $verificationPageUrl }}" style="display:inline-block;padding:15px 24px;background:#19324f;border-radius:9px;color:#ffffff;text-decoration:none;font-weight:700;">Verify email &amp; confirm appointment</a>
                <p style="margin:18px 0 0;color:#66798b;font-size:13px;line-height:1.6;">This link expires in 24 hours. Your appointment remains pending until you verify your email.</p>
                <p style="margin:20px 0 0;color:#66798b;font-size:13px;line-height:1.6;">If you didn’t request this appointment, you can safely ignore this email.</p>
            </div>
        </div>
        <p style="padding:18px 8px 0;color:#7b8d9e;font-size:12px;line-height:1.5;">SOG Glass &amp; Aluminum · Appointment notifications</p>
    </div>
</body>
</html>
