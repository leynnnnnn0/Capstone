@php
    $summary = $report['summary'];
    $logoPath = public_path('images/sog-logo.png');
    $logo = is_file($logoPath) ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath)) : null;
    $filters = $report['filters'];
    $money = fn ($value) => 'PHP ' . number_format((float) $value, 2);
    $date = fn ($value) => $value ? \Carbon\CarbonImmutable::parse($value)->format('M j, Y g:i A') : '-';
@endphp

<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>SOG Sales Report</title>
    <style>
        @page { size: A4; margin: 12mm; }
        * { box-sizing: border-box; }
        html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        body { margin: 0; color: #111; font-family: Arial, sans-serif; font-size: 10px; line-height: 1.45; }
        h1, h2, p { margin: 0; }
        h1 { font-size: 23px; letter-spacing: -0.02em; }
        h2 { color: #8b6508; font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; margin-bottom: 8px; }
        .muted { color: #777; }
        .header { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; border-bottom: 3px solid #b8860b; padding-bottom: 14px; margin-bottom: 16px; }
        .brand { display: flex; align-items: center; gap: 12px; }
        .logo { width: 55px; height: 55px; object-fit: contain; }
        .brand-name { font-size: 15px; font-weight: 600; }
        .report-title { text-align: right; }
        .report-title p { margin-top: 3px; }
        .filters { display: flex; gap: 22px; color: #555; margin-bottom: 16px; font-size: 9px; }
        .filters strong { color: #111; }
        .summary { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-bottom: 20px; }
        .card { border: 1px solid #e7e3da; border-radius: 5px; padding: 10px; background: #fafaf8; break-inside: avoid; }
        .card:first-child { border-top: 3px solid #b8860b; padding-top: 8px; }
        .card .label { color: #777; font-size: 8px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
        .card .value { margin-top: 4px; font-size: 13px; font-weight: 700; overflow-wrap: anywhere; }
        section { margin-bottom: 20px; }
        table { width: 100%; border-collapse: collapse; }
        thead { display: table-header-group; }
        tr { break-inside: avoid; page-break-inside: avoid; }
        th, td { border-bottom: 1px solid #e8e8e5; padding: 7px 6px; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
        th { background: #111; color: #fff; font-size: 8px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
        .right { text-align: right; white-space: nowrap; }
        .pill { display: inline-block; border: 1px solid #e2cf9f; border-radius: 12px; color: #8b6508; padding: 1px 6px; font-size: 9px; font-weight: 700; }
        .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        .footer { border-top: 1px solid #e5e5e5; color: #888; font-size: 9px; padding-top: 10px; }
    </style>
</head>
<body>
    <header class="header">
        <div class="brand">
            @if ($logo)<img class="logo" src="{{ $logo }}" alt="SOG logo">@endif
            <div>
                <div class="brand-name">SOG Glass &amp; Aluminum Services</div>
                <p class="muted">Sales and payment records</p>
            </div>
        </div>
        <div class="report-title">
            <h1>Sales Report</h1>
            <p class="muted">Generated {{ $generatedAt->format('M j, Y g:i A') }}</p>
        </div>
    </header>
    <div class="filters">
        <div><strong>From:</strong> {{ $filters['date_from'] ?: 'All' }}</div>
        <div><strong>To:</strong> {{ $filters['date_to'] ?: 'All' }}</div>
        <div><strong>Grouped:</strong> {{ ucfirst($filters['group_by'] ?? 'day') }}</div>
    </div>

    <section class="summary">
        <div class="card"><div class="label">Net Sales</div><div class="value">{{ $money($summary['net_sales']) }}</div></div>
        <div class="card"><div class="label">Paid Sales</div><div class="value">{{ $money($summary['gross_sales']) }}</div></div>
        <div class="card"><div class="label">Outstanding</div><div class="value">{{ $money($summary['outstanding_amount']) }}</div></div>
        <div class="card"><div class="label">Collection Rate</div><div class="value">{{ number_format($summary['collection_rate'], 1) }}%</div></div>
        <div class="card"><div class="label">Pending</div><div class="value">{{ $money($summary['pending_amount']) }}</div></div>
        <div class="card"><div class="label">Refunded</div><div class="value">{{ $money($summary['refunded_amount']) }}</div></div>
        <div class="card"><div class="label">Extra Charges Paid</div><div class="value">{{ $money($summary['additional_charges_paid']) }}</div></div>
        <div class="card"><div class="label">Average Payment</div><div class="value">{{ $money($summary['average_payment']) }}</div></div>
    </section>

    <section>
        <h2>Recent Payments</h2>
        <table>
            <thead>
                <tr>
                    <th>Payment</th>
                    <th>Work Job</th>
                    <th>Customer</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th class="right">Amount</th>
                    <th>Recorded</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['tables']['recent_payments'] as $payment)
                    <tr>
                        <td>{{ $payment['payment_number'] }}</td>
                        <td>{{ $payment['work_job_number'] ?: '-' }}</td>
                        <td>{{ $payment['customer'] ?: $payment['email'] ?: '-' }}</td>
                        <td>{{ $payment['type_label'] }}<br><span class="muted">{{ $payment['method_label'] }}</span></td>
                        <td><span class="pill">{{ $payment['status_label'] }}</span></td>
                        <td class="right">{{ $money($payment['amount']) }}</td>
                        <td>{{ $date($payment['recorded_at']) }}</td>
                    </tr>
                @empty
                    <tr><td colspan="7" class="muted">No payments found.</td></tr>
                @endforelse
            </tbody>
        </table>
    </section>

    <div class="two-col">
        <section>
            <h2>Top Products</h2>
            <table>
                <thead>
                    <tr>
                        <th>Product</th>
                        <th class="right">Revenue</th>
                        <th class="right">Pieces</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse ($report['charts']['top_products'] as $product)
                        <tr>
                            <td>{{ $product['name'] }}</td>
                            <td class="right">{{ $money($product['revenue']) }}</td>
                            <td class="right">{{ $product['pieces'] }}</td>
                        </tr>
                    @empty
                        <tr><td colspan="3" class="muted">No product revenue yet.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </section>

        <section>
            <h2>Outstanding Work Jobs</h2>
            <table>
                <thead>
                    <tr>
                        <th>Work Job</th>
                        <th>Customer</th>
                        <th class="right">Remaining</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse ($report['tables']['outstanding_work_jobs'] as $workJob)
                        <tr>
                            <td>{{ $workJob['work_job_number'] }}<br><span class="muted">{{ $workJob['status_label'] }}</span></td>
                            <td>{{ $workJob['customer'] }}</td>
                            <td class="right">{{ $money($workJob['remaining_amount']) }}</td>
                        </tr>
                    @empty
                        <tr><td colspan="3" class="muted">No outstanding balances.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </section>
    </div>

    <footer class="footer">
        This report is generated from payment records and work job balances in SOG Glass & Aluminum.
    </footer>
</body>
</html>
