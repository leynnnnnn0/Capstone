<?php

use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    public function up(): void
    {
        $admin = Role::findOrCreate('admin', 'web');
        $permissions = collect(RoleAndPermissionSeeder::PERMISSIONS)
            ->map(fn ($name) => Permission::findOrCreate($name, 'web'));
        $admin->givePermissionTo($permissions);

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        // Preserve role permissions that may have been customized after deployment.
    }
};
