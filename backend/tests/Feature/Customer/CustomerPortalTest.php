<?php

use App\Enums\AppointmentStatus;
use App\Enums\WorkJobStatus;
use App\Models\Appointment;
use App\Models\Quotation;
use App\Models\QuotationItem;
use App\Models\User;
use App\Models\WorkJob;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;

uses(RefreshDatabase::class);

it('lists only appointments belonging to the authenticated customer', function () {
    $customer = User::factory()->create([
        'role' => 'customer',
        'email' => 'customer@gmail.com',
        'phone_number' => '+639123456789',
    ]);

    $own = Appointment::factory()->create([
        'user_id' => $customer->id,
        'email' => 'customer@gmail.com',
        'phone_number' => '+63 912 345 6789',
    ]);

    Appointment::factory()->create([
        'email' => 'other@gmail.com',
        'phone_number' => '+63 999 999 9999',
    ]);

    $this->actingAs($customer)
        ->getJson('/api/v1/customer/appointments')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $own->id);
});

it('allows a customer to create an appointment without quote items', function () {
    $customer = User::factory()->create([
        'role' => 'customer',
        'email' => 'customer@gmail.com',
        'phone_number' => '+639123456789',
    ]);

    $this->actingAs($customer)
        ->postJson('/api/v1/customer/appointments', [
            'first_name' => 'Juan',
            'last_name' => 'Dela Cruz',
            'phone_number' => '+639123456789',
            'address' => '123 Test Street',
            'preferred_date' => now()->addDays(3)->format('Y-m-d'),
            'preferred_time' => 'afternoon',
            'service_type' => 'inspection',
            'consent' => true,
        ])
        ->assertCreated()
        ->assertJsonPath('data.status', 'pending');
});

it('allows customer edits only while appointment is pending', function () {
    $customer = User::factory()->create([
        'role' => 'customer',
        'email' => 'customer@gmail.com',
    ]);

    $appointment = Appointment::factory()->create([
        'user_id' => $customer->id,
        'email' => 'customer@gmail.com',
        'status' => AppointmentStatus::Confirmed,
    ]);

    $this->actingAs($customer)
        ->putJson("/api/v1/customer/appointments/{$appointment->id}", [
            'first_name' => $appointment->first_name,
            'last_name' => $appointment->last_name,
            'phone_number' => $appointment->phone_number,
            'address' => 'Updated Address',
            'preferred_date' => now()->addDays(4)->format('Y-m-d'),
            'preferred_time' => 'morning',
            'appointment_date' => now()->addDays(4)->format('Y-m-d'),
            'appointment_time_from' => '09:00',
            'travel_duration_minutes' => 60,
            'service_type' => 'inspection',
        ])
        ->assertStatus(422)
        ->assertJsonPath('message', 'Only pending appointments can be edited.');
});

it('lets customers reschedule confirmed appointments before work job creation', function () {
    Mail::fake();
    User::factory(2)->create(['role' => 'staff']);

    $customer = User::factory()->create([
        'role' => 'customer',
        'email' => 'customer@gmail.com',
    ]);

    $appointment = Appointment::factory()->create([
        'user_id' => $customer->id,
        'email' => 'customer@gmail.com',
        'status' => AppointmentStatus::Confirmed,
        'appointment_date' => now()->addDays(2)->format('Y-m-d'),
        'appointment_time_from' => '09:00',
        'appointment_time_until' => '11:00',
    ]);

    $newDate = now()->addDays(5)->format('Y-m-d');

    $this->actingAs($customer)
        ->patchJson("/api/v1/customer/appointments/{$appointment->id}/reschedule", [
            'appointment_date' => $newDate,
            'appointment_time_from' => '13:00',
            'appointment_time_until' => '15:00',
            'reason' => 'Customer requested a later inspection slot.',
        ])
        ->assertOk()
        ->assertJsonPath('data.status', 'rescheduled')
        ->assertJsonPath('data.appointment_date', $newDate)
        ->assertJsonPath('data.appointment_time_from', '13:00')
        ->assertJsonPath('data.appointment_time_until', '15:00')
        ->assertJsonPath('data.can_reschedule', false);

    expect($appointment->fresh()->remarks()->where('action', 'rescheduled')->exists())->toBeTrue();
});

it('enforces the Manila calendar date cutoff for customer appointment changes', function (
    string $action,
    string $utcTime,
    bool $allowed
) {
    Mail::fake();
    $this->travelTo(Carbon::parse($utcTime, 'UTC'));
    User::factory(2)->create(['role' => 'staff']);

    $customer = User::factory()->create(['role' => 'customer']);
    $appointment = Appointment::factory()->create([
        'user_id' => $customer->id,
        'status' => AppointmentStatus::Confirmed,
        'appointment_date' => '2026-11-17',
        'appointment_time_from' => '09:00',
        'appointment_time_until' => '11:00',
    ]);
    $url = "/api/v1/customer/appointments/{$appointment->id}";

    $this->actingAs($customer)->getJson($url)
        ->assertOk()
        ->assertJsonPath('data.can_cancel', $allowed)
        ->assertJsonPath('data.can_reschedule', $allowed)
        ->assertJsonPath('data.customer_change_cutoff_passed', ! $allowed);

    $response = $this->patchJson("{$url}/{$action}", [
        'reason' => 'Change of plans.',
        'appointment_date' => '2026-11-20',
        'appointment_time_from' => '13:00',
        'appointment_time_until' => '15:00',
    ]);

    if ($allowed) {
        $response->assertOk()->assertJsonPath('data.status', $action === 'cancel' ? 'cancelled' : 'rescheduled');
    } else {
        $response->assertUnprocessable()
            ->assertJsonPath('message', 'You can cancel or reschedule only before the scheduled date, Philippine time.');
        expect($appointment->refresh()->status)->toBe(AppointmentStatus::Confirmed)
            ->and($appointment->appointment_date)->toBe('2026-11-17')
            ->and($appointment->remarks()->count())->toBe(0);
    }
})->with(['cancel', 'reschedule'])->with([
    'one second before Manila midnight' => ['2026-11-16 15:59:59', true],
    'at Manila midnight' => ['2026-11-16 16:00:00', false],
    'after the scheduled date' => ['2026-11-17 16:00:00', false],
]);

it('lets customers cancel but not delete appointments', function () {
    Mail::fake();

    $customer = User::factory()->create([
        'role' => 'customer',
        'email' => 'customer@gmail.com',
    ]);

    $appointment = Appointment::factory()->create([
        'user_id' => $customer->id,
        'email' => 'customer@gmail.com',
        'status' => AppointmentStatus::Pending,
    ]);

    $this->actingAs($customer)
        ->deleteJson("/api/v1/customer/appointments/{$appointment->id}")
        ->assertStatus(405);

    $this->actingAs($customer)
        ->patchJson("/api/v1/customer/appointments/{$appointment->id}/cancel", [
            'reason' => 'Need to reschedule later.',
        ])
        ->assertOk()
        ->assertJsonPath('data.status', 'cancelled');
});

it('lists customer work jobs without allowing creation', function () {
    $customer = User::factory()->create([
        'role' => 'customer',
        'phone_number' => '+639123456789',
    ]);

    $workJob = WorkJob::factory()->create([
        'user_id' => $customer->id,
        'phone_number' => '+63 912 345 6789',
    ]);

    $this->actingAs($customer)
        ->getJson('/api/v1/customer/work-jobs')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $workJob->id);

    $this->actingAs($customer)
        ->postJson('/api/v1/customer/work-jobs', [])
        ->assertStatus(405);
});

it('lets customers rate completed work jobs', function () {
    $customer = User::factory()->create([
        'role' => 'customer',
        'phone_number' => '+639123456789',
    ]);

    $workJob = WorkJob::factory()->completed()->create([
        'user_id' => $customer->id,
        'phone_number' => '+63 912 345 6789',
    ]);

    $this->actingAs($customer)
        ->postJson("/api/v1/customer/work-jobs/{$workJob->id}/rating", [
            'rating' => 4,
            'comment' => 'Good service.',
        ])
        ->assertOk()
        ->assertJsonPath('data.rating.rating', 4)
        ->assertJsonPath('data.rating.comment', 'Good service.');

    expect($workJob->fresh()->rating?->rating)->toBe(4);
});

it('does not let customers rate unfinished work jobs', function () {
    $customer = User::factory()->create(['role' => 'customer']);
    $workJob = WorkJob::factory()->create([
        'user_id' => $customer->id,
        'status' => WorkJobStatus::Confirmed,
    ]);

    $this->actingAs($customer)
        ->postJson("/api/v1/customer/work-jobs/{$workJob->id}/rating", [
            'rating' => 5,
        ])
        ->assertStatus(422)
        ->assertJsonPath('errors.rating.0', 'You can rate a work job only after it is completed.');
});

it('prevents customers from accessing staff appointment endpoints', function () {
    $customer = User::factory()->create([
        'role' => 'customer',
    ]);

    $this->actingAs($customer)
        ->getJson('/api/v1/appointments')
        ->assertForbidden();
});

it('lets only the appointment owner approve the reviewed quotation', function () {
    $customer = User::factory()->create(['role' => 'customer']);
    $otherCustomer = User::factory()->create(['role' => 'customer']);
    $appointment = Appointment::factory()->create([
        'user_id' => $customer->id,
        'status' => AppointmentStatus::Completed,
    ]);
    $quotation = Quotation::factory()->create(['appointment_id' => $appointment->id]);
    $items = QuotationItem::factory()->count(2)->create(['quotation_id' => $quotation->id]);
    $endpoint = "/api/v1/customer/appointments/{$appointment->id}/quotation/approve";
    $payload = ['item_ids' => $items->modelKeys()];

    $this->actingAs($otherCustomer)->postJson($endpoint, $payload)->assertNotFound();
    $this->actingAs($customer)
        ->postJson($endpoint, ['item_ids' => [$items->first()->id]])
        ->assertConflict();
    expect($quotation->quotation_items()->where('status', 'for_acceptance')->count())->toBe(2);

    $this->postJson($endpoint, $payload)
        ->assertOk()
        ->assertJsonPath('data.quotation.items.0.status', 'approved')
        ->assertJsonPath('data.quotation.items.1.status', 'approved')
        ->assertJsonPath('data.quotation.signature_status', 'unsigned');

    $this->postJson($endpoint, $payload)->assertOk();
});

it('lets customers cancel pending appointments even on or after the requested date', function (string $date) {
    Mail::fake();
    $this->travelTo(Carbon::parse('2026-12-05 11:30:00', 'Asia/Manila'));
    $customer = User::factory()->create(['role' => 'customer']);
    $appointment = Appointment::factory()->create([
        'user_id' => $customer->id,
        'status' => AppointmentStatus::Pending,
        'appointment_date' => $date,
        'appointment_time_from' => '13:00',
        'appointment_time_until' => '14:00',
    ]);
    $url = "/api/v1/customer/appointments/{$appointment->id}";

    $this->actingAs($customer)->getJson($url)
        ->assertOk()
        ->assertJsonPath('data.can_cancel', true)
        ->assertJsonPath('data.customer_change_cutoff_passed', false);

    $this->patchJson("{$url}/cancel", ['reason' => 'The visit is no longer needed.'])
        ->assertOk()
        ->assertJsonPath('data.status', 'cancelled');

    expect($appointment->fresh()->status)->toBe(AppointmentStatus::Cancelled);
})->with(['2026-12-05', '2026-12-04']);

it('rejects rescheduling into a slot occupied by pending appointments', function () {
    Mail::fake();
    $this->travelTo(Carbon::parse('2026-12-05 10:00:00', 'Asia/Manila'));
    $customer = User::factory()->create(['role' => 'customer']);
    $workers = User::factory(2)->create(['role' => 'staff']);
    $appointment = Appointment::factory()->create([
        'user_id' => $customer->id,
        'status' => AppointmentStatus::Confirmed,
        'appointment_date' => '2026-12-06',
        'appointment_time_from' => '09:00',
        'appointment_time_until' => '10:00',
    ]);
    $appointment->workers()->sync($workers->modelKeys());
    $occupied = Appointment::factory()->create([
        'status' => AppointmentStatus::Pending,
        'preferred_date' => '2026-12-07',
        'preferred_time' => 'afternoon',
        'appointment_date' => '2026-12-07',
        'appointment_time_from' => '13:00',
        'appointment_time_until' => '14:00',
    ]);
    $occupied->workers()->sync($workers->modelKeys());

    $this->actingAs($customer)->patchJson("/api/v1/customer/appointments/{$appointment->id}/reschedule", [
        'appointment_date' => '2026-12-07',
        'appointment_time_from' => '13:00',
        'appointment_time_until' => '14:00',
        'reason' => 'Change of plans.',
    ])->assertUnprocessable();

    expect($appointment->refresh()->appointment_date)->toBe('2026-12-06')
        ->and($appointment->status)->toBe(AppointmentStatus::Confirmed)
        ->and($appointment->workers()->count())->toBe(2)
        ->and($appointment->remarks()->count())->toBe(0);
});

it('allows quotation approval after a work job is created from either customer page', function (string $page) {
    \Illuminate\Support\Facades\Event::fake();
    $customer = User::factory()->create(['role' => 'customer']);
    $other = User::factory()->create(['role' => 'customer']);
    $appointment = Appointment::factory()->create(['user_id' => $customer->id, 'status' => AppointmentStatus::Completed]);
    $quotation = Quotation::factory()->noDiscount()->create(['appointment_id' => $appointment->id]);
    $item = QuotationItem::factory()->create(['quotation_id' => $quotation->id, 'status' => 'for_acceptance', 'total_amount' => 7920]);
    $job = \App\Models\WorkJob::factory()->create([
        'user_id' => $customer->id, 'appointment_id' => $appointment->id, 'quotation_id' => $quotation->id,
        'status' => 'confirmed', 'is_down_payment_required' => true, 'down_payment_percentage' => 50,
    ]);
    $recordId = $page === 'appointments' ? $appointment->id : $job->id;
    $url = "/api/v1/customer/{$page}/{$recordId}/quotation/approve";
    $payload = ['item_ids' => [$item->id]];
    $this->actingAs($other)->postJson($url, $payload)->assertNotFound();
    $this->actingAs($customer)->postJson($url, ['item_ids' => [$item->id + 1]])->assertConflict();
    $this->postJson($url, $payload)->assertOk()->assertJsonPath('data.quotation.items.0.status', 'approved');
    $this->getJson("/api/v1/customer/work-jobs/{$job->id}")
        ->assertOk()->assertJsonPath('data.payment_summary.down_payment_amount', 3960)
        ->assertJsonPath('data.payment_summary.can_pay_down_payment', true);
    $this->postJson($url, $payload)->assertOk();
})->with(['appointments', 'work-jobs']);

it('blocks quotation approval for closed work jobs', function (string $page, string $status) {
    $customer = User::factory()->create(['role' => 'customer']);
    $appointment = Appointment::factory()->create(['user_id' => $customer->id, 'status' => AppointmentStatus::Completed]);
    $quotation = Quotation::factory()->create(['appointment_id' => $appointment->id]);
    $item = QuotationItem::factory()->create(['quotation_id' => $quotation->id]);
    $job = \App\Models\WorkJob::factory()->create([
        'user_id' => $customer->id, 'appointment_id' => $appointment->id, 'quotation_id' => $quotation->id, 'status' => $status,
    ]);
    $recordId = $page === 'appointments' ? $appointment->id : $job->id;
    $this->actingAs($customer)->postJson("/api/v1/customer/{$page}/{$recordId}/quotation/approve", ['item_ids' => [$item->id]])->assertUnprocessable();
    expect($item->refresh()->status)->toBe('for_acceptance');
})->with(['appointments', 'work-jobs'])->with(['cancelled', 'no_show', 'completed']);
