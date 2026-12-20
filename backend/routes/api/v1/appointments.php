<?php

use App\Http\Controllers\Appointments\AppointmentController;
use App\Http\Controllers\Appointments\CancelAppointmentController;
use App\Http\Controllers\Appointments\ConfirmAppointmentController;
use App\Http\Controllers\Appointments\MarkCompletedController;
use App\Http\Controllers\Appointments\MarkInProgressController;
use App\Http\Controllers\Appointments\MarkNoShowController;
use App\Http\Controllers\Appointments\MarkOnTheWayController;
use App\Http\Controllers\Appointments\ReopenAppointmentController;
use App\Http\Controllers\Appointments\RescheduleAppointmentController;
use Illuminate\Support\Facades\Route;

Route::prefix('appointments')->group(function () {
    Route::post('{appointment}/verify-email', \App\Http\Controllers\Appointments\VerifyAppointmentEmailController::class)
        ->middleware(['signed:relative', 'throttle:10,1'])
        ->name('appointments.verify-email');
    Route::get('/availability', [\App\Http\Controllers\Appointments\AppointmentAvailabilityController::class, 'show']);
    Route::post('/', [AppointmentController::class, 'store'])
        ->middleware('throttle:public-booking');

    Route::middleware(['auth:sanctum', 'account.role:admin,owner,staff'])->group(function () {
        Route::get('/', [AppointmentController::class, 'index']);
        Route::get('{appointment}/available-slots', [\App\Http\Controllers\Appointments\AppointmentAvailabilityController::class, 'forAssignedStaff']);
        Route::get('{appointment}', [AppointmentController::class, 'show']);
        Route::put('{appointment}', [AppointmentController::class, 'update']);
        Route::patch('{appointment}/confirm', ConfirmAppointmentController::class);
        Route::patch('{appointment}/cancel', CancelAppointmentController::class);
        Route::patch('{appointment}/reopen', ReopenAppointmentController::class);
        Route::patch('{appointment}/reschedule', RescheduleAppointmentController::class);
        Route::patch('{appointment}/on-the-way', MarkOnTheWayController::class);
        Route::patch('{appointment}/in-progress', MarkInProgressController::class);
        Route::patch('{appointment}/no-show', MarkNoShowController::class);
        Route::patch('{appointment}/complete', MarkCompletedController::class);
    });
});
