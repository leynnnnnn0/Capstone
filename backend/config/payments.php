<?php

return [
    // 100 allows custom amounts up to the remaining balance. Below 100 fixes
    // the refund to that percentage of the original payment, less past refunds.
    // Zero disables refunds.
    'refund_percentage' => env('REFUND_PERCENTAGE', 100),
];
