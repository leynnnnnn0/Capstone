<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RoleAndPermissionSeeder extends Seeder
{
    public const PERMISSIONS = [
        'dashboard.view',
        'users.view',
        'users.create',
        'users.update',
        'users.delete',
        'roles.view',
        'roles.manage',
        'products.view',
        'products.manage',
        'appointments.view',
        'appointments.create',
        'appointments.update',
        'appointments.cancel',
        'appointments.status',
        'ar-measurements.view',
        'ar-measurements.create',
        'ar-measurements.review',
        'quotations.view',
        'quotations.manage',
        'payments.view',
        'payments.refund',
        'work-jobs.view',
        'work-jobs.create',
        'work-jobs.update',
        'work-jobs.status',
        'calendar.view',
        'audits.view',
        'database.manage',
        'reports.view',
    ];

    public const ROLES = [
        'admin' => [
            'dashboard.view', 'users.view', 'users.create', 'users.update', 'users.delete',
            'roles.view', 'roles.manage', 'audits.view', 'database.manage',
        ],
        'owner' => [
            'dashboard.view',
            'products.view',
            'products.manage',
            'appointments.view',
            'appointments.create',
            'appointments.update',
            'appointments.cancel',
            'appointments.status',
            'ar-measurements.view',
            'ar-measurements.create',
            'ar-measurements.review',
            'quotations.view',
            'quotations.manage',
            'payments.view',
            'payments.refund',
            'work-jobs.view',
            'work-jobs.create',
            'work-jobs.update',
            'work-jobs.status',
            'calendar.view',
            'reports.view',
        ],
        'staff' => [
            'dashboard.view',
            'appointments.view',
            'appointments.status',
            'ar-measurements.view',
            'ar-measurements.create',
            'ar-measurements.review',
            'quotations.view',
            'work-jobs.view',
            'work-jobs.update',
            'work-jobs.status',
            'calendar.view',
        ],
        'customer' => [
            'ar-measurements.view',
            'ar-measurements.create',
        ],
    ];

    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach (self::PERMISSIONS as $permission) {
            Permission::findOrCreate($permission, 'web');
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach (self::ROLES as $roleName => $permissions) {
            Role::findOrCreate($roleName, 'web')->syncPermissions($permissions);
        }

        User::query()->each(function (User $user) {
            $role = $user->role ?: 'customer';

            if (array_key_exists($role, self::ROLES) && ! $user->hasRole($role)) {
                $user->assignRole($role);
            }
        });

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
