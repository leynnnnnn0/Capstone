<?php

use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(RoleAndPermissionSeeder::class);
});

it('allows the admin to manage system and business modules', function () {
    $admin = User::factory()->create(['role' => 'admin']);
    $admin->assignRole('admin');
    Sanctum::actingAs($admin);

    $this->getJson('/api/v1/users')->assertOk();
    $this->getJson('/api/v1/audits')->assertOk();
    $this->getJson('/api/v1/appointments')->assertOk();
    $this->getJson('/api/v1/work-jobs')->assertOk();
    $this->getJson('/api/v1/sales')->assertOk();
    $this->getJson('/api/v1/payments')->assertOk();
    $this->postJson('/api/v1/products', [])->assertUnprocessable();
    expect($admin->hasAllPermissions(RoleAndPermissionSeeder::ROLES['owner']))->toBeTrue();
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

it('upgrades existing admin permissions without removing custom permissions', function () {
    $adminRole = \Spatie\Permission\Models\Role::findByName('admin', 'web');
    $customPermission = \Spatie\Permission\Models\Permission::findOrCreate('custom.view', 'web');
    $adminRole->syncPermissions(['users.view', $customPermission]);

    $migration = require database_path('migrations/2026_12_17_000000_grant_admin_business_permissions.php');
    $migration->up();
    $migration->up();

    expect($adminRole->fresh()->hasAllPermissions([
        ...RoleAndPermissionSeeder::PERMISSIONS,
        'custom.view',
    ]))->toBeTrue();
});
