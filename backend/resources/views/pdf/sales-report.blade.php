@php
    $summary = $report['summary'];
    $filters = $report['filters'];
    $logoPath = public_path('images/sog-logo.png');
    $logo = is_file($logoPath) ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath)) : null;
    $money = fn ($value) => 'PHP ' . number_format((float) $value, 2);
    $date = fn ($value) => $value ? \Carbon\CarbonImmutable::parse($value)->format('M j, Y') : 'All dates';
    $dateTime = fn ($value) => $value ? \Carbon\CarbonImmutable::parse($value)->format('M j, Y g:i A') : '-';
    $dueLabel = fn ($value) => $value ? ucwords(str_replace('_', ' ', $value)) : 'Balance';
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
        body { margin: 0; font-family: Arial, sans-serif; font-size: 9px; line-height: 1.45; color: #203247; }
        h1, h2, h3, p { margin: 0; }
        h1 { font-size: 25px; letter-spacing: -0.5px; }
        h2 { font-size: 15px; color: #162d4a; }
        h3 { font-size: 12px; color: #162d4a; }
        .muted { color: #63758a; }
        .header { display: flex; justify-content: space-between; align-items: center; gap: 20px; border-bottom: 2px solid #dbe5ef; padding-bottom: 15px; margin-bottom: 15px; }
        .brand { display: flex; align-items: center; gap: 10px; }
        .logo { width: 48px; height: 48px; object-fit: contain; }
        .brand-name { font-size: 13px; font-weight: bold; color: #162d4a; }
        .report-title { text-align: right; }
        .eyebrow { color: #527394; font-size: 8px; font-weight: bold; letter-spacing: 1.2px; text-transform: uppercase; }
        .filters { display: flex; gap: 32px; padding: 11px 13px; background: #f0f5f9; border: 1px solid #dbe5ef; border-radius: 6px; margin-bottom: 17px; }
        .filters strong { display: block; color: #5a6f85; font-size: 8px; text-transform: uppercase; }
        .summary { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin-bottom: 20px; }
        .metric { grid-column: span 2; min-width: 0; padding: 11px; border: 1px solid #dbe5ef; border-radius: 6px; background: #f8fafc; break-inside: avoid; }
        .metric.small { grid-column: span 3; }
        .metric.lead { background: #eaf2fa; border-color: #b9d2e9; }
        .metric-label { color: #506982; font-size: 8px; font-weight: bold; }
        .metric-value { margin-top: 5px; font-size: 15px; font-weight: bold; color: #162d4a; overflow-wrap: anywhere; }
        .metric-note { margin-top: 3px; color: #718298; font-size: 8px; }
        section { margin-bottom: 14px; }
        .section-heading { margin-bottom: 9px; break-after: avoid; page-break-after: avoid; }
        .section-heading p { margin-top: 2px; color: #718298; }
        table { width: 100%; border-collapse: collapse; table-layout: fixed; }
        thead { display: table-header-group; }
        tr { break-inside: avoid; page-break-inside: avoid; }
        th, td { padding: 7px 6px; border-bottom: 1px solid #e2e9f0; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
        th { background: #edf3f8; color: #526b82; font-size: 8px; font-weight: bold; }
        .right { text-align: right; }
        .amount { white-space: nowrap; }
        .detail { display: block; color: #718298; font-size: 8px; margin-top: 2px; }
        .empty { padding: 12px 6px; color: #718298; }
        .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
        .footer { color: #718298; font-size: 8px; border-top: 1px solid #dbe5ef; padding-top: 9px; }
    </style>
</head>
<body>
    <header class="header">
        <div class="brand">
            @if ($logo)<img class="logo" src="{{ $logo }}" alt="SOG logo">@endif
            <div><div class="brand-name">SOG Glass and Aluminum</div><div class="muted">Sales and project management</div></div>
        </div>
        <div class="report-title"><div class="eyebrow">Sales report</div><h1>Sales overview</h1><p class="muted">Generated {{ $generatedAt->format('M j, Y g:i A') }}</p></div>
    </header>

    <div class="filters">
        <div><strong>From</strong>{{ $date($filters['date_from']) }}</div>
        <div><strong>To</strong>{{ $date($filters['date_to']) }}</div>
        <div><strong>Group by</strong>{{ ($filters['group_by'] ?? 'day') === 'month' ? 'Monthly' : 'Daily' }}</div>
    </div>
    <p class="muted" style="margin: -8px 0 15px; font-size: 8px;">Payment activity and completed counts use the selected period. Outstanding balances reflect current work job balances.</p>

    <section class="summary">
        <div class="metric lead"><div class="metric-label">Net Sales</div><div class="metric-value">{{ $money($summary['net_sales']) }}</div><div class="metric-note">Collected revenue</div></div>
        <div class="metric"><div class="metric-label">Outstanding</div><div class="metric-value">{{ $money($summary['outstanding_amount']) }}</div><div class="metric-note">Remaining work job balance</div></div>
        <div class="metric"><div class="metric-label">Total Outstanding Down Payment</div><div class="metric-value">{{ $money($summary['outstanding_down_payment_amount']) }}</div><div class="metric-note">Unpaid required down payments</div></div>
        <div class="metric small"><div class="metric-label">Completed Appointments</div><div class="metric-value">{{ number_format($summary['completed_appointments']) }}</div></div>
        <div class="metric small"><div class="metric-label">Completed Work Jobs</div><div class="metric-value">{{ number_format($summary['completed_work_jobs']) }}</div></div>
    </section>

    <section>
        <div class="section-heading"><h2>Sales Trend</h2><p>Paid and pending amounts by {{ ($filters['group_by'] ?? 'day') === 'month' ? 'month' : 'day' }}.</p></div>
        <table><thead><tr><th>Period</th><th class="right">Paid sales</th><th class="right">Pending</th><th class="right">Payments</th></tr></thead><tbody>
            @forelse ($report['charts']['sales_by_period'] as $row)
                <tr><td>{{ $row['period'] }}</td><td class="right amount">{{ $money($row['sales']) }}</td><td class="right amount">{{ $money($row['pending']) }}</td><td class="right">{{ $row['payments'] }}</td></tr>
            @empty<tr><td colspan="4" class="empty">No sales trend yet.</td></tr>@endforelse
        </tbody></table>
    </section>

    <section>
        <div class="section-heading"><h2>Payment Methods</h2><p>Revenue split by payment channel.</p></div>
        <table><thead><tr><th>Method</th><th class="right">Payments</th><th class="right">Revenue</th></tr></thead><tbody>
            @forelse ($report['charts']['payment_methods'] as $row)
                <tr><td>{{ $row['method'] }}</td><td class="right">{{ $row['count'] }}</td><td class="right amount">{{ $money($row['value']) }}</td></tr>
            @empty<tr><td colspan="3" class="empty">No paid methods yet.</td></tr>@endforelse
        </tbody></table>
    </section>

    <section>
        <div class="section-heading"><h2>Recent Payments</h2><p>Recent payment activity for the selected period.</p></div>
        <table><thead><tr><th style="width:15%">Payment</th><th style="width:15%">Work Job</th><th style="width:18%">Customer</th><th style="width:17%">Type / Method</th><th style="width:10%">Status</th><th class="right" style="width:13%">Amount</th><th style="width:12%">Recorded</th></tr></thead><tbody>
            @forelse ($report['tables']['recent_payments'] as $payment)
                <tr><td>{{ $payment['payment_number'] ?: '-' }}</td><td>{{ $payment['work_job_number'] ?: '-' }}</td><td>{{ $payment['customer'] ?: $payment['email'] ?: '-' }}</td><td>{{ $payment['type_label'] ?: '-' }}<span class="detail">{{ $payment['method_label'] ?: '-' }}</span></td><td>{{ $payment['status_label'] ?: '-' }}</td><td class="right amount">{{ $money($payment['amount']) }}</td><td>{{ $dateTime($payment['recorded_at']) }}</td></tr>
            @empty<tr><td colspan="7" class="empty">No payments found.</td></tr>@endforelse
        </tbody></table>
    </section>

    <section>
        <div class="section-heading"><h2>Outstanding Balances</h2><p>Current work jobs awaiting collection. Up to 10 work jobs are shown.</p></div>
        <table><thead><tr><th>Work Job</th><th>Customer</th><th>Next Due</th><th class="right">Paid</th><th class="right">Remaining</th></tr></thead><tbody>
            @forelse ($report['tables']['outstanding_work_jobs'] as $job)
                <tr><td>{{ $job['work_job_number'] }}<span class="detail">{{ $job['status_label'] ?: '-' }}@if ($job['schedule']) · {{ $job['schedule'] }}@endif</span></td><td>{{ $job['customer'] }}</td><td>{{ $dueLabel($job['next_due_type']) }}<span class="detail">{{ $money($job['next_due_amount']) }}</span></td><td class="right amount">{{ $money($job['paid_amount']) }}</td><td class="right amount">{{ $money($job['remaining_amount']) }}</td></tr>
            @empty<tr><td colspan="5" class="empty">No outstanding balances.</td></tr>@endforelse
        </tbody></table>
    </section>

    <section>
        <div class="section-heading"><h2>What Drove Sales</h2><p>Payment types and products contributing to sales.</p></div>
        <div class="two-col">
            <div><h3>Payment Types</h3><table><thead><tr><th>Type</th><th class="right">Payments</th><th class="right">Revenue</th></tr></thead><tbody>
                @forelse ($report['charts']['payment_types'] as $row)
                    <tr><td>{{ $row['type'] }}</td><td class="right">{{ $row['count'] }}</td><td class="right amount">{{ $money($row['value']) }}</td></tr>
                @empty<tr><td colspan="3" class="empty">No payment types yet.</td></tr>@endforelse
            </tbody></table></div>
            <div><h3>Top Products</h3><table><thead><tr><th>Product</th><th class="right">Pieces</th><th class="right">Revenue</th></tr></thead><tbody>
                @forelse ($report['charts']['top_products'] as $product)
                    <tr><td>{{ $product['name'] }}</td><td class="right">{{ $product['pieces'] }}</td><td class="right amount">{{ $money($product['revenue']) }}</td></tr>
                @empty<tr><td colspan="3" class="empty">No product revenue yet.</td></tr>@endforelse
            </tbody></table></div>
        </div>
        <p class="muted" style="margin-top: 7px; font-size: 8px;">Top products reflect approved quotation items attached to paid work jobs.</p>
    </section>

</body>
</html>
