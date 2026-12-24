<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\WorldSetting;
use Illuminate\Support\Facades\Schema;

final class WorldConfigService
{
    /**
     * @return list<array{id: string, name: string, tagline: string, status: string, enabled: bool}>
     */
    public static function defaultDestinations(): array
    {
        return [
            [
                'id' => 'christmas-village',
                'name' => 'Christmas Village',
                'tagline' => 'The snow-lit central plaza, glowing Christmas tree, and lantern paths.',
                'status' => 'available',
                'enabled' => true,
            ],
            [
                'id' => 'letter-house',
                'name' => 'The Letter House',
                'tagline' => 'Letters You Needed — curated warmth for every season of the heart.',
                'status' => 'available',
                'enabled' => true,
            ],
            [
                'id' => 'gift-workshop',
                'name' => 'Mystery Gift Workshop',
                'tagline' => 'Open a carefully wrapped seasonal keepsake or gentle surprise.',
                'status' => 'available',
                'enabled' => true,
            ],
            [
                'id' => 'wishing-garden',
                'name' => 'The Wishing Garden',
                'tagline' => 'Leave a private reflection or share a wish beneath glowing stars.',
                'status' => 'available',
                'enabled' => true,
            ],
            [
                'id' => 'kindness-square',
                'name' => 'Kindness Square',
                'tagline' => 'A community gratitude wall and unbroken chain of appreciation.',
                'status' => 'available',
                'enabled' => true,
            ],
            [
                'id' => 'cozy-cabin',
                'name' => 'The Cozy Cabin',
                'tagline' => 'Rest by a quiet hearth with optional winter ambience.',
                'status' => 'available',
                'enabled' => true,
            ],
            [
                'id' => 'memory-lane',
                'name' => 'Memory Lane',
                'tagline' => 'Preserve 2026 highlights, scrapbook moments, and time capsules.',
                'status' => 'available',
                'enabled' => true,
            ],
            [
                'id' => 'new-years-observatory',
                'name' => "New Year's Observatory",
                'tagline' => 'Count down to January 1, 2027 in Philippine Time beneath fireworks.',
                'status' => 'available',
                'enabled' => true,
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function getPublicConfig(): array
    {
        $stored = [];

        if (Schema::hasTable('world_settings')) {
            /** @var array<string, mixed> $stored */
            $stored = WorldSetting::query()
                ->pluck('value', 'key')
                ->all();
        }

        $features = is_array($stored['features'] ?? null) ? $stored['features'] : [];
        $destinations = is_array($stored['destinations'] ?? null)
            ? array_values($stored['destinations'])
            : self::defaultDestinations();

        $sanitizerAvailable = (new MediaSanitizerService)->isSanitizerAvailable();

        return [
            'app_name' => is_string($stored['app_name'] ?? null)
                ? $stored['app_name']
                : 'HolidayVerse 2026',
            'season' => is_string($stored['season'] ?? null)
                ? $stored['season']
                : '2026-holiday',
            'timezone' => is_string($stored['timezone'] ?? null)
                ? $stored['timezone']
                : TimeService::PHILIPPINE_TIMEZONE,
            'new_year_target_iso' => is_string($stored['new_year_target_iso'] ?? null)
                ? $stored['new_year_target_iso']
                : TimeService::DEFAULT_NEW_YEAR_TARGET_ISO,
            'features' => [
                'submissions_enabled' => (bool) ($features['submissions_enabled'] ?? true),
                'memory_uploads_enabled' => $sanitizerAvailable && (bool) ($features['memory_uploads_enabled'] ?? true),
                'webgl_recommended' => (bool) ($features['webgl_recommended'] ?? true),
            ],
            'destinations' => $destinations,
        ];
    }
}
