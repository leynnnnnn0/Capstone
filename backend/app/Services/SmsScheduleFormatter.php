<?php

namespace App\Services;

use Carbon\CarbonImmutable;

class SmsScheduleFormatter
{
    public static function format(mixed $date, mixed $from, mixed $until): ?string
    {
        if (! $date || ! $from || ! $until) {
            return null;
        }

        return CarbonImmutable::parse($date)->format('F j, Y') . ' '
            . CarbonImmutable::parse($from)->format('g:i a') . ' - '
            . CarbonImmutable::parse($until)->format('g:i a');
    }
}
