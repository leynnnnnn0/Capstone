<?php

use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(RoleAndPermissionSeeder::class);
});

it('limits the admin to system management endpoints', function () {
    $admin = User::factory()->create(['role' => 'admin']);
    $admin->assignRole('admin');
    Sanctum::actingAs($admin);

    $this->getJson('/api/v1/users')->assertOk();
    $this->getJson('/api/v1/audits')->assertOk();
    $this->getJson('/api/v1/appointments')->assertForbidden();
    $this->getJson('/api/v1/work-jobs')->assertForbidden();
    $this->getJson('/api/v1/sales')->assertForbidden();
    $this->postJson('/api/v1/products', [])->assertForbidden();
});

it('allows the owner business endpoints but not system management', function () {
    $owner = User::factory()->create(['role' => 'owner']);
    $owner->assignRole('owner');
    Sanctum::actingAs($owner);

    $this->getJson('/api/v1/users')->assertForbidden();
    $this->getJson('/api/v1/audits')->assertForbidden();
    $this->getJson('/api/v1/database/backups')->assertForbidden();
    $this->getJson('/api/v1/appointments')->assertOk();
});
