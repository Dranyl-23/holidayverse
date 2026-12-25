<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use App\Enums\ModerationStatus;
use App\Models\KindnessMessage;
use App\Models\Memory;
use App\Models\Wish;
use Carbon\Carbon;
use Carbon\CarbonImmutable;
use Database\Seeders\Phase5DestinationsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

final class Phase5DestinationsApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_observatory_time_returns_authoritative_philippine_time_without_caching(): void
    {
        CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-31T23:59:30+08:00'));

        try {
            $res = $this->getJson('/api/v1/celebrations/time');
            $res->assertOk()
                ->assertJsonPath('data.timezone', 'Asia/Manila')
                ->assertJsonPath('data.remaining_ms', 30_000)
                ->assertJsonPath('data.has_arrived', false);

            $this->assertStringContainsString('no-store', (string) $res->headers->get('Cache-Control'));
        } finally {
            Carbon::setTestNow();
            CarbonImmutable::setTestNow();
        }
    }

    public function test_mystery_gift_workshop_draws_gifts_with_exclusions_and_cycle_reset(): void
    {
        $this->seed(Phase5DestinationsSeeder::class);

        $this->getJson('/api/v1/gifts/categories')
            ->assertOk()
            ->assertJsonCount(4, 'data');

        $seen = [];
        for ($i = 0; $i < 3; $i++) {
            $res = $this->postJson('/api/v1/gifts/draw', [
                'category' => 'keepsakes',
                'exclude' => $seen,
            ])->assertOk();

            $id = $res->json('data.public_id');
            $this->assertIsString($id);
            $this->assertNotContains($id, $seen);
            $this->assertSame('keepsakes', $res->json('data.category'));
            array_unshift($seen, $id);
        }

        // All 3 keepsakes seen -> cycle_reset avoids repeating the immediately previous gift
        $cycled = $this->postJson('/api/v1/gifts/draw', [
            'category' => 'keepsakes',
            'exclude' => $seen,
        ])->assertOk();

        $this->assertSame('cycle_reset', $cycled->json('meta.selection_note'));
        $this->assertNotSame($seen[0], $cycled->json('data.public_id'));
    }

    public function test_wishes_enforce_moderation_gate_and_strict_private_token_isolation(): void
    {
        $this->seed(Phase5DestinationsSeeder::class);

        // Attacker attempts to bypass moderation by injecting moderation_status=approved
        $publicSubmit = $this->postJson('/api/v1/wishes', [
            'content' => '<script>alert(1)</script> Wishing joy for everyone in 2027!',
            'display_alias' => '<b>Tester</b>',
            'visibility' => 'public',
            'moderation_status' => 'approved',
        ])->assertCreated();

        $publicId = $publicSubmit->json('data.public_id');
        $this->assertSame('pending', $publicSubmit->json('data.moderation_status'));

        // Pending wish MUST NOT appear in public feed
        $feed = $this->getJson('/api/v1/wishes')->assertOk();
        $ids = collect($feed->json('data'))->pluck('public_id')->all();
        $this->assertNotContains($publicId, $ids);

        // Confirm HTML tags were stripped server-side
        $stored = Wish::query()->where('public_id', $publicId)->firstOrFail();
        $this->assertStringNotContainsString('<script>', $stored->content);
        $this->assertSame('Tester', $stored->display_alias);

        // Private wish receives one-time token; unauthorized fetches must return 403
        $privateSubmit = $this->postJson('/api/v1/wishes', [
            'content' => 'My secret 2027 personal wish.',
            'visibility' => 'private',
        ])->assertCreated();

        $privateId = $privateSubmit->json('data.public_id');
        $privateToken = $privateSubmit->json('data.private_token');
        $this->assertIsString($privateToken);

        $this->getJson('/api/v1/wishes/private/'.$privateId)->assertForbidden();
        $this->getJson('/api/v1/wishes/private/'.$privateId, [
            'X-Private-Token' => 'wrong-token',
        ])->assertForbidden();

        $this->getJson('/api/v1/wishes/private/'.$privateId, [
            'X-Private-Token' => $privateToken,
        ])->assertOk()
            ->assertJsonPath('data.public_id', $privateId)
            ->assertJsonPath('data.content', 'My secret 2027 personal wish.');
    }

    public function test_kindness_wall_chains_and_report_threshold_auto_hides_reported_item(): void
    {
        $this->seed(Phase5DestinationsSeeder::class);

        $wall = $this->getJson('/api/v1/kindness')->assertOk();
        $this->assertGreaterThanOrEqual(4, count($wall->json('data')));

        $targetPublicId = '01JFV2026KND00000000000003';

        // Submit chain reply -> stored as pending
        $this->postJson('/api/v1/kindness', [
            'message_type' => 'chain',
            'content' => 'Adding another link of gratitude to the chain!',
            'parent_public_id' => $targetPublicId,
        ])->assertCreated()
            ->assertJsonPath('data.moderation_status', 'pending');

        // Duplicate report from the same visitor must NOT double-increment report_count
        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.10'])
            ->postJson('/api/v1/reports', [
                'target_type' => 'kindness',
                'target_public_id' => $targetPublicId,
                'reason_code' => 'spam',
            ])->assertCreated();

        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.10'])
            ->postJson('/api/v1/reports', [
                'target_type' => 'kindness',
                'target_public_id' => $targetPublicId,
                'reason_code' => 'spam',
            ])->assertOk()
            ->assertJsonPath('data.already_reported', true);

        $this->assertSame(1, KindnessMessage::query()->where('public_id', $targetPublicId)->firstOrFail()->report_count);

        // 2 additional distinct reporters bring total to 3 and trigger automatic return to pending
        foreach (['203.0.113.11', '203.0.113.12'] as $ip) {
            $this->withServerVariables(['REMOTE_ADDR' => $ip])
                ->postJson('/api/v1/reports', [
                    'target_type' => 'kindness',
                    'target_public_id' => $targetPublicId,
                    'reason_code' => 'spam',
                ])->assertCreated();
        }

        $target = KindnessMessage::query()->where('public_id', $targetPublicId)->firstOrFail();
        $this->assertSame(ModerationStatus::Pending, $target->moderation_status);
        $this->assertSame(3, $target->report_count);
    }

    public function test_private_time_capsule_enforces_server_unlock_timestamp_and_rejects_svg_uploads(): void
    {
        $t1 = CarbonImmutable::parse('2026-12-25T10:00:00+08:00');
        Carbon::setTestNow($t1);
        CarbonImmutable::setTestNow($t1);

        try {
            $create = $this->postJson('/api/v1/memories', [
                'entry_type' => 'time_capsule',
                'title' => 'Letter to My 2027 Self',
                'body' => 'Open this only after New Year 2027 arrives!',
                'visibility' => 'public', // Server must force time_capsule to private
                'unlock_at' => '2027-01-01T00:00:00+08:00',
            ])->assertCreated();

            $publicId = $create->json('data.public_id');
            $token = $create->json('data.private_token');

            $this->assertSame('private', $create->json('data.visibility'));
            $this->assertIsString($token);

            // Before unlock_at: server MUST conceal body even with valid private token
            $this->getJson('/api/v1/memories/private/'.$publicId, [
                'X-Private-Token' => $token,
            ])->assertOk()
                ->assertJsonPath('data.locked', true)
                ->assertJsonPath('data.body', null);

            // Public listing must never contain private time capsule
            $publicIds = collect($this->getJson('/api/v1/memories')->json('data'))->pluck('public_id')->all();
            $this->assertNotContains($publicId, $publicIds);

            // Advance clock past unlock_at -> capsule unlocks cleanly with valid token
            $t2 = CarbonImmutable::parse('2027-01-01T00:05:00+08:00');
            Carbon::setTestNow($t2);
            CarbonImmutable::setTestNow($t2);

            $this->getJson('/api/v1/memories/private/'.$publicId, [
                'X-Private-Token' => $token,
            ])->assertOk()
                ->assertJsonPath('data.locked', false)
                ->assertJsonPath('data.body', 'Open this only after New Year 2027 arrives!');

            // Verify SVG XSS upload is rejected cleanly (422 or 503 if GD unavailable)
            $svg = UploadedFile::fake()->createWithContent(
                'evil.svg',
                '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
            );
            $uploadRes = $this->post('/api/v1/memories', [
                'entry_type' => 'scrapbook',
                'title' => 'Malicious SVG Attempt',
                'body' => 'Testing upload rejection safety.',
                'visibility' => 'public',
                'photo' => $svg,
            ], ['Accept' => 'application/json']);

            $this->assertContains($uploadRes->getStatusCode(), [422, 503]);
            $this->assertSame(0, Memory::query()->where('title', 'Malicious SVG Attempt')->count());
        } finally {
            Carbon::setTestNow();
            CarbonImmutable::setTestNow();
        }
    }
}
