<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\AdminRole;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminUsersSeeder extends Seeder
{
    /**
     * Seeds local/staging RBAC accounts (super_admin, moderator, editor).
     * In production, requires explicit ADMIN_SEED_PASSWORD in server environment.
     */
    public function run(): void
    {
        $password = env('ADMIN_SEED_PASSWORD');
        if (! is_string($password) || strlen($password) < 12) {
            if (app()->isProduction()) {
                $this->command?->warn('Skipping AdminUsersSeeder in production because ADMIN_SEED_PASSWORD is not set.');

                return;
            }
            $password = 'HolidayVerse2026!Dev';
        }

        $accounts = [
            [
                'public_id' => '01JFV2026ADM00000000000001',
                'name' => 'Village Super Admin',
                'email' => 'admin@holidayverse.local',
                'role' => AdminRole::SuperAdmin,
            ],
            [
                'public_id' => '01JFV2026ADM00000000000002',
                'name' => 'Village Moderator',
                'email' => 'moderator@holidayverse.local',
                'role' => AdminRole::Moderator,
            ],
            [
                'public_id' => '01JFV2026ADM00000000000003',
                'name' => 'Letters Editor',
                'email' => 'editor@holidayverse.local',
                'role' => AdminRole::Editor,
            ],
        ];

        foreach ($accounts as $acc) {
            User::query()->updateOrCreate(
                ['email' => $acc['email']],
                [
                    'public_id' => $acc['public_id'],
                    'name' => $acc['name'],
                    'password' => Hash::make($password),
                    'role' => $acc['role'],
                    'is_active' => true,
                ],
            );
        }
    }
}
