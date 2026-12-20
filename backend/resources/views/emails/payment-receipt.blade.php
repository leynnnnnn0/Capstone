<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Payment receipt</title>
</head>
<body style="margin:0;background:#eef3f8;font-family:Arial,Helvetica,sans-serif;color:#192f48">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td align="center" style="padding:28px 12px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #dae4ef;border-radius:16px">
        <tr><td align="center" style="padding:16px 26px 0">
            <img src="{{ $message->embed(public_path('images/sog-logo.png')) }}"
                 alt="SOG Glass &amp; Aluminum" width="112" height="112"
                 style="display:block;margin:0 auto;border:0">
        </td></tr>
        <tr><td style="padding:14px 26px 12px">
            <h1 style="font-size:25px;margin:0 0 14px;text-align:center">Payment received</h1>
            <p style="font-size:15px;line-height:1.6;margin:0 0 22px;text-align:center">Hi {{ $workJob->first_name }}, thank you for your payment. We’ve applied it to work job <strong>{{ $workJob->work_job_number }}</strong>.</p>
            <div style="background:#eff7f5;border-radius:12px;padding:20px;text-align:center;color:#116350">
                <div style="font-size:13px;font-weight:bold">Amount received</div>
                <div style="margin-top:6px;font-size:30px;font-weight:bold">{{ $payment->currency }} {{ number_format((float) $payment->amount, 2) }}</div>
            </div>
            <table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.5;border-collapse:collapse">
                @foreach ([
                    'Receipt number' => $payment->payment_number,
                    'Date paid' => $paidAt . ' PHT',
                    'Payment type' => $payment->displayTypeLabel(),
                    'Method' => $payment->method->label(),
                    'PayPal transaction' => $payment->provider_capture_id,
                ] as $label => $value)
                    @if ($value)
                        <tr>
                            <th scope="row" align="left" style="padding:14px 8px 14px 0;border-bottom:1px solid #e4ebf3;color:#53667b;font-weight:normal">{{ $label }}</th>
                            <td align="right" style="padding:14px 0;border-bottom:1px solid #e4ebf3;font-weight:bold;overflow-wrap:anywhere">{{ $value }}</td>
                        </tr>
                    @endif
                @endforeach
            </table>
        </td></tr>
        <tr><td style="padding:10px 26px 26px;color:#53667b;font-size:13px;line-height:1.6">
            Please keep this email for your records. If you have questions, contact our team and include your receipt number.
            <br><a style="color:#245888" href="{{ rtrim(config('app.frontend_url'), '/') }}/contact">Contact SOG Glass &amp; Aluminum</a>
        </td></tr>
    </table>
</td></tr>
</table>
</body>
</html>
