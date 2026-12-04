<?php

return [
    'mode' => env('PAYPAL_MODE', 'sandbox'),
    'client_id' => env('PAYPAL_CLIENT_ID'),
    'client_secret' => env('PAYPAL_CLIENT_SECRET'),
    'currency' => env('PAYPAL_CURRENCY', 'PHP'),
    // Applied transparently to the payable checkout total. Set to 0 to disable.
    'checkout_discount' => (float) env('PAYPAL_CHECKOUT_DISCOUNT', 0),

    'base_urls' => [
        'sandbox' => 'https://api-m.sandbox.paypal.com',
        'live' => 'https://api-m.paypal.com',
    ],
];
