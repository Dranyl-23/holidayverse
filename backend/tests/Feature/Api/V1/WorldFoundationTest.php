<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use App\Models\WorldSetting;
use Database\Seeders\WorldSettingsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class WorldFoundationTest extends TestCase
{
    use RefreshDatabase;

    public function test_health_endpoint_returns_uniform_envelope_and_security_headers(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'DENY')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
            ->assertJsonStructure([
                'data' => [
                    'status',
                    'database',
                    'timezone',
                    'server_time_utc',
                    'server_time_manila',
                ],
                'meta' => [
                    'timestamp_utc',
                ],
            ])
            ->assertJsonPath('data.status', 'ok')
            ->assertJsonPath('data.database', 'connected')
            ->assertJsonPath('data.timezone', 'Asia/Manila');
    }

    public function test_world_config_returns_all_eight_destinations_and_respects_database_settings(): void
    {
        $this->seed(WorldSettingsSeeder::class);

        WorldSetting::query()->updateOrCreate(
            ['key' => 'season'],
            ['value' => '2026-christmas-live'],
        );

        $response = $this->getJson('/api/v1/world/config');

        $response
            ->assertOk()
            ->assertJsonPath('data.app_name', 'HolidayVerse 2026')
            ->assertJsonPath('data.season', '2026-christmas-live')
            ->assertJsonPath('data.timezone', 'Asia/Manila')
            ->assertJsonPath('data.new_year_target_iso', '2027-01-01T00:00:00+08:00')
            ->assertJsonCount(8, 'data.destinations');
    }

    public function test_unknown_api_route_returns_standard_json_error_envelope(): void
    {
        $response = $this->getJson('/api/v1/does-not-exist');

        $response
            ->assertNotFound()
            ->assertJsonPath('data', null)
            ->assertJsonPath('error.code', 'NOT_FOUND');
    }
}
