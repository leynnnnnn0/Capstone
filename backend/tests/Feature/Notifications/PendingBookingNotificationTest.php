<?php

use App\Enums\AppointmentStatus;
use App\Models\Appointment;
use App\Models\User;
use App\Services\Realtime\RealtimeNotificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('does not notify customers about their own pending booking', function (bool $guestBooking) {
    $customer = User::factory()->create(['role' => 'customer']);
    $appointment = Appointment::factory()->create([
        'user_id' => $customer->id,
        'email' => $customer->email,
        'status' => AppointmentStatus::Pending,
    ]);
    app(RealtimeNotificationService::class)->appointmentChanged(
        $appointment, 'booked', 'A new appointment was booked.', $guestBooking ? null : $customer,
    );
    expect($customer->notifications()->count())->toBe(0);
})->with([true, false]);

it('still notifies customers when an owner confirms their appointment', function () {
    $customer = User::factory()->create(['role' => 'customer']);
    $owner = User::factory()->create(['role' => 'owner']);
    $appointment = Appointment::factory()->create([
        'user_id' => $customer->id,
        'status' => AppointmentStatus::Confirmed,
    ]);
    app(RealtimeNotificationService::class)->appointmentChanged(
        $appointment, 'confirmed', 'Appointment confirmed and scheduled.', $owner,
    );
    expect($customer->notifications()->count())->toBe(1)
        ->and($customer->notifications()->first()->data['action'])->toBe('confirmed');
});


it('uses staff-specific wording for customer bookings without changing customer confirmation', function (bool $verifiedByEmail) {
    $permission = \Spatie\Permission\Models\Permission::findOrCreate('appointments.view', 'web');
    $worker = User::factory()->create(['role' => 'staff']);
    $worker->givePermissionTo($permission);
    $customer = User::factory()->create(['role' => 'customer']);
    $appointment = Appointment::factory()->create(['user_id' => $customer->id, 'status' => AppointmentStatus::Confirmed]);
    $appointment->workers()->sync([$worker->id]);
    app(RealtimeNotificationService::class)->appointmentChanged(
        $appointment, 'confirmed', 'Appointment confirmed and scheduled.', $verifiedByEmail ? null : $customer,
    );
    expect($worker->notifications()->first()->data['title'])->toBe('Appointment booked by customer')
        ->and($worker->notifications()->first()->data['message'])->toBe("{$appointment->full_name} booked an appointment.");
    if ($verifiedByEmail) {
        expect($customer->notifications()->first()->data['title'])->toBe('Appointment Confirmed')
            ->and($customer->notifications()->first()->data['message'])->toBe('Appointment confirmed and scheduled.');
    }
})->with([true, false]);
