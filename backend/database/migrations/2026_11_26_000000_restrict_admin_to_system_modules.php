<?php

use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    public function up(): void
    {
        $adminPermissions = [
            'dashboard.view', 'users.view', 'users.create', 'users.update', 'users.delete',
            'roles.view', 'roles.manage', 'audits.view', 'database.manage',
        ];

        $admin = Role::query()->where('name', 'admin')->where('guard_name', 'web')->first();
        if ($admin) {
            $admin->syncPermissions(collect($adminPermissions)->map(fn ($name) => Permission::findOrCreate($name, 'web')));
        }

        $owner = Role::query()->where('name', 'owner')->where('guard_name', 'web')->first();
        $owner?->permissions()->detach(Permission::query()->where('guard_name', 'web')
            ->whereIn('name', ['users.view', 'users.create', 'users.update', 'users.delete', 'roles.view', 'roles.manage'])
            ->pluck('id'));

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        // Role permissions may have been customized since this migration ran.
    }
};
