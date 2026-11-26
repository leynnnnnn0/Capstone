<?php

namespace App\Services\Tracking;

use App\Models\Appointment;
use App\Models\WorkJob;
use Illuminate\Database\Eloquent\ModelNotFoundException;

class TrackingService
{
    public function find(string $reference): array
    {
        $reference = strtoupper(trim($reference));

        if (str_starts_with($reference, 'WJ-')) {
            return $this->workJobResult($reference);
        }

        return $this->appointmentResult($reference);
    }

    private function appointmentResult(string $reference): array
    {
        $appointment = Appointment::query()
            ->where('appointment_number', $reference)
            ->with([
                'workers',
                'remarks',
                'remarks.appointment',
                'quotation.quotation_items.options',
            ])
            ->first();

        if (!$appointment) {
            throw new ModelNotFoundException('Tracking reference was not found.');
        }

        $quotation = $appointment->quotation;
        $items = $quotation?->quotation_items ?? collect();

        return [
            'type' => 'appointment',
            'reference_number' => $appointment->appointment_number,
            'status' => $appointment->status->value,
            'preferred_date' => $appointment->preferred_date,
            'preferred_time' => $appointment->preferred_time,
            'appointment_date' => $appointment->appointment_date,
            'appointment_time_from' => $appointment->appointment_time_from,
            'appointment_time_until' => $appointment->appointment_time_until,
            'service_type' => $appointment->service_type,
            'has_quotation' => $quotation !== null,
            'items' => $this->items($items),
            'grand_total' => $this->grandTotal($quotation),
            'discount' => (float) ($quotation->discount ?? 0),
            'quotation_notes' => $quotation?->notes,
            'quotation_expires_at' => $quotation?->expires_at?->toDateString(),
            'workers' => $appointment->workers->pluck('full_name')->values(),
            'remarks' => $appointment->remarks
                ->sortByDesc('created_at')
                ->map(fn($remark) => [
                    'action' => $remark->action,
                    'message' => $remark->message,
                    'by' => $remark->user_id ? 'SOG Team' : 'System',
                    'created_at' => $remark->created_at?->toDateTimeString(),
                ])
                ->values(),
        ];
    }

    private function workJobResult(string $reference): array
    {
        $workJob = WorkJob::query()
            ->where('work_job_number', $reference)
            ->with(['workers', 'remarks.user', 'quotation.quotation_items.options'])
            ->first();

        if (!$workJob) {
            throw new ModelNotFoundException('Tracking reference was not found.');
        }

        $quotation = $workJob->quotation;
        $items = $quotation?->quotation_items ?? collect();

        return [
            'type' => 'work_job',
            'reference_number' => $workJob->work_job_number,
            'status' => $workJob->status->value,
            'scheduled_date' => $workJob->scheduled_date,
            'scheduled_time_from' => $workJob->scheduled_time_from,
            'scheduled_time_until' => $workJob->scheduled_time_until,
            'service_type' => $workJob->service_type,
            'has_quotation' => $quotation !== null,
            'items' => $this->items($items),
            'grand_total' => $this->grandTotal($quotation),
            'discount' => (float) ($quotation->discount ?? 0),
            'quotation_notes' => $quotation?->notes,
            'quotation_expires_at' => $quotation?->expires_at?->toDateString(),
            'workers' => $workJob->workers->pluck('full_name')->values(),
            'remarks' => $workJob->remarks
                ->sortByDesc('created_at')
                ->map(fn($remark) => [
                    'action' => $remark->action,
                    'message' => $remark->message,
                    'by' => $remark->user_id ? 'SOG Team' : 'System',
                    'created_at' => $remark->created_at?->toDateTimeString(),
                ])
                ->values(),
        ];
    }

    private function items($items): array
    {
        return $items
            ->map(fn($item) => [
                'name' => $item->name,
                'size' => $this->size($item),
                'options' => $item->options->pluck('option_name')->values(),
                'pieces' => $item->pieces,
                'total_amount' => (float) $item->total_amount,
                'status' => $item->status,
            ])
            ->values()
            ->all();
    }

    private function size($item): ?string
    {
        if ($item->width && $item->height) {
            return $this->centimeters($item->width).' x '.$this->centimeters($item->height).' cm';
        }

        if ($item->width) {
            return $this->centimeters($item->width).' cm';
        }

        return null;
    }

    private function centimeters($meters): string
    {
        return rtrim(rtrim(number_format((float) $meters * 100, 2, '.', ''), '0'), '.');
    }

    private function grandTotal($quotation): float
    {
        if (!$quotation) return 0;

        $subtotal = $quotation->quotation_items->sum(fn($item) => (float) $item->total_amount);
        $charges = collect($quotation->charges ?? [])->sum(fn ($charge) => (float) $charge['amount']);
        return max(0, $subtotal + $charges - (float) ($quotation->discount ?? 0));
    }
}
