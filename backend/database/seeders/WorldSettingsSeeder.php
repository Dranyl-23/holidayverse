<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\WorldSetting;
use App\Services\TimeService;
use App\Services\WorldConfigService;
use Illuminate\Database\Seeder;

final class WorldSettingsSeeder extends Seeder
{
    public function run(): void
    {
        $defaults = [
            'app_name' => 'HolidayVerse 2026',
            'season' => '2026-holiday',
            'timezone' => TimeService::PHILIPPINE_TIMEZONE,
            'new_year_target_iso' => TimeService::DEFAULT_NEW_YEAR_TARGET_ISO,
            'features' => [
                'submissions_enabled' => false,
                'memory_uploads_enabled' => false,
                'webgl_recommended' => true,
            ],
            'destinations' => WorldConfigService::defaultDestinations(),
        ];

        foreach ($defaults as $key => $value) {
            WorldSetting::query()->updateOrCreate(
                ['key' => $key],
                ['value' => $value],
            );
        }
    }
}
