<?php

use App\Http\Controllers\TestController;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Broadcast;


Route::get('/test/products', [TestController::class, 'getProducts']);

Broadcast::routes(['middleware' => ['auth:sanctum']]);

require __DIR__ . '/api/auth.php';
require __DIR__ . '/api/customer_auth.php';
require __DIR__ . '/api/user.php';

Route::prefix('v1')->group(function () {
    require __DIR__ . '/api/v1/ar_measurements.php';
    require __DIR__ . '/api/v1/appointments.php';
    require __DIR__ . '/api/v1/audits.php';
    require __DIR__ . '/api/v1/categories.php';
    require __DIR__ . '/api/v1/customer.php';
    require __DIR__ . '/api/v1/database.php';
    require __DIR__ . '/api/v1/notifications.php';
    require __DIR__ . '/api/v1/payments.php';
    require __DIR__ . '/api/v1/products.php';
    require __DIR__ . '/api/v1/quotations.php';
    require __DIR__ . '/api/v1/sales.php';
    require __DIR__ . '/api/v1/tracking.php';
    require __DIR__ . '/api/v1/users.php';
    require __DIR__ . '/api/v1/work_jobs.php';
    require __DIR__ . '/api/v1/workers.php';
});
