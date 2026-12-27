<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use App\Enums\ModerationStatus;
use App\Models\CabinMessage;
use App\Models\KindnessMessage;
use App\Models\Memory;
use App\Models\Wish;
use Carbon\Carbon;
use Carbon\CarbonImmutable;
use Database\Seeders\LettersSeeder;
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

        // Clean sincere public wish auto-publishes immediately so visitors see it right away
        $cleanPublic = $this->postJson('/api/v1/wishes', [
            'content' => 'Wishing everyone warmth, health, and bright mornings in 2027.',
            'display_alias' => 'Snow Friend',
            'visibility' => 'public',
        ])->assertCreated();

        $cleanPublicId = $cleanPublic->json('data.public_id');
        $this->assertSame('approved', $cleanPublic->json('data.moderation_status'));

        $updatedFeed = $this->getJson('/api/v1/wishes')->assertOk();
        $updatedIds = collect($updatedFeed->json('data'))->pluck('public_id')->all();
        $this->assertContains($cleanPublicId, $updatedIds);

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

        // Clean chain reply auto-publishes immediately and appears inside parent's chain_replies
        $cleanChain = $this->postJson('/api/v1/kindness', [
            'message_type' => 'chain',
            'content' => 'Adding another link of gratitude to the chain!',
            'parent_public_id' => $targetPublicId,
        ])->assertCreated();
        $cleanChain->assertJsonPath('data.moderation_status', 'approved');
        $cleanChainId = $cleanChain->json('data.public_id');

        $wallAfter = $this->getJson('/api/v1/kindness')->assertOk();
        $parentRow = collect($wallAfter->json('data'))->firstWhere('public_id', $targetPublicId);
        $this->assertIsArray($parentRow);
        $replyIds = collect($parentRow['chain_replies'] ?? [])->pluck('public_id')->all();
        $this->assertContains($cleanChainId, $replyIds);

        // Suspicious/spam link submission is still held as pending
        $this->postJson('/api/v1/kindness', [
            'message_type' => 'gratitude',
            'content' => 'Visit https://spam.example.com for free holiday coins now!',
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

    public function test_visitors_can_submit_custom_letters_with_content_safety_screening(): void
    {
        $this->seed(LettersSeeder::class);

        $clean = $this->postJson('/api/v1/letters', [
            'category_slug' => 'new-beginnings',
            'title' => 'A Warm Note for Next Winter',
            'body' => 'Take a deep breath tonight. You made it through harder days than you remember, and warmer mornings are already on their way.',
            'attribution' => 'A Friend in Manila',
        ])->assertCreated();

        $clean->assertJsonPath('data.status', 'published');
        $letterId = (string) $clean->json('data.public_id');
        $this->assertNotSame('', $letterId);
        $this->assertSame('A Warm Note for Next Winter', $clean->json('data.letter.title'));

        // Published custom letter is immediately fetchable by share link
        $this->getJson('/api/v1/letters/'.$letterId)
            ->assertOk()
            ->assertJsonPath('data.title', 'A Warm Note for Next Winter')
            ->assertJsonPath('data.attribution', 'A Friend in Manila');

        // Suspicious XSS/link letter stays in_review and is NOT publicly readable
        $flagged = $this->postJson('/api/v1/letters', [
            'category_slug' => 'new-beginnings',
            'title' => '<b>Promo Letter</b>',
            'body' => 'Check out https://phishing.example.com right now for secret holiday prizes and more!',
        ])->assertCreated();

        $flagged->assertJsonPath('data.status', 'in_review');
        $this->assertNull($flagged->json('data.letter'));
        $flaggedId = (string) $flagged->json('data.public_id');
        $this->getJson('/api/v1/letters/'.$flaggedId)->assertNotFound();
    }

    public function test_cozy_cabin_hangout_presence_chat_reactions_reporting_and_leave(): void
    {
        $token = 'cabin_session_test_0123456789';

        // Join lounge via heartbeat
        $this->postJson('/api/v1/cabin/heartbeat', [
            'session_token' => $token,
            'display_name' => 'Alfie',
            'mood' => 'cocoa',
            'seat' => 'hearth',
        ])->assertOk()
            ->assertJsonPath('data.active_count', 1)
            ->assertJsonPath('data.display_name', 'Alfie')
            ->assertJsonPath('data.seat', 'hearth');

        // Post a clean chat message -> immediately visible
        $chat = $this->postJson('/api/v1/cabin/messages', [
            'session_token' => $token,
            'display_name' => 'Alfie',
            'kind' => 'chat',
            'body' => 'Merry Christmas everyone, pull up a chair by the fireplace!',
        ])->assertCreated();
        $chat->assertJsonPath('data.moderation_status', 'approved');
        $chatPublicId = (string) $chat->json('data.public_id');

        // Post a cozy reaction -> immediately visible
        $this->postJson('/api/v1/cabin/messages', [
            'session_token' => $token,
            'display_name' => 'Alfie',
            'kind' => 'reaction',
            'reaction_key' => 'fire',
        ])->assertCreated()
            ->assertJsonPath('data.moderation_status', 'approved')
            ->assertJsonPath('data.reaction_key', 'fire');

        // Flagged XSS chat message stays pending and is excluded from public lounge
        $flaggedChat = $this->postJson('/api/v1/cabin/messages', [
            'session_token' => $token,
            'display_name' => 'Sneaky',
            'kind' => 'chat',
            'body' => '<script>alert(1)</script> visit https://bad.example.com',
        ])->assertCreated();
        $flaggedChat->assertJsonPath('data.moderation_status', 'pending');

        // Verify lounge returns active guest + 2 approved messages only
        $lounge = $this->getJson('/api/v1/cabin/lounge?session_token='.$token)->assertOk();
        $lounge->assertJsonPath('data.active_count', 1);
        $this->assertTrue((bool) $lounge->json('data.guests.0.is_self'));
        $this->assertCount(2, $lounge->json('data.messages'));

        // Three unique reporters auto-hide the cabin message (and 'other' requires a real explanation)
        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.50'])
            ->postJson('/api/v1/reports', [
                'target_type' => 'cabin',
                'target_public_id' => $chatPublicId,
                'reason_code' => 'other',
                'details' => 'hi',
            ])->assertUnprocessable();

        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.51'])
            ->postJson('/api/v1/reports', [
                'target_type' => 'cabin',
                'target_public_id' => $chatPublicId,
                'reason_code' => 'other',
                'details' => '<b>Off-topic</b> spam message in cabin lounge',
            ])->assertCreated();

        $this->assertDatabaseHas('content_reports', [
            'reportable_type' => 'cabin',
            'reason_code' => 'other',
            'details' => 'Off-topic spam message in cabin lounge',
        ]);

        foreach (['203.0.113.52', '203.0.113.53'] as $ip) {
            $this->withServerVariables(['REMOTE_ADDR' => $ip])
                ->postJson('/api/v1/reports', [
                    'target_type' => 'cabin',
                    'target_public_id' => $chatPublicId,
                    'reason_code' => 'inappropriate',
                ])->assertCreated();
        }
        $hiddenMsg = CabinMessage::query()->where('public_id', $chatPublicId)->firstOrFail();
        $this->assertSame(ModerationStatus::Pending, $hiddenMsg->moderation_status);

        // Leave lounge cleanly clears guest presence
        $this->postJson('/api/v1/cabin/leave', [
            'session_token' => $token,
        ])->assertOk()
            ->assertJsonPath('data.left', true);

        $afterLeave = $this->getJson('/api/v1/cabin/lounge')->assertOk();
        $afterLeave->assertJsonPath('data.active_count', 0);
    }

    public function test_private_shareable_letters_require_token_and_stay_excluded_from_public_discovery(): void
    {
        $this->seed(LettersSeeder::class);

        $beforeCategories = $this->getJson('/api/v1/letters/categories')->assertOk();
        $beforeCount = (int) collect($beforeCategories->json('data'))
            ->firstWhere('slug', 'love-and-appreciation')['published_count'];

        $created = $this->postJson('/api/v1/letters', [
            'category_slug' => 'love-and-appreciation',
            'title' => 'For Your Quiet December Evening',
            'recipient_name' => 'Maya',
            'body' => 'Thank you for walking beside me through every season this year. May 2027 bring you steady joy and peaceful mornings.',
            'attribution' => 'Your Old Friend',
            'is_private' => true,
        ])->assertCreated();

        $created->assertJsonPath('data.status', 'published')
            ->assertJsonPath('data.is_private', true)
            ->assertJsonPath('data.letter.recipient_name', 'Maya')
            ->assertJsonPath('data.letter.is_private', true);

        $publicId = (string) $created->json('data.public_id');
        $shareToken = (string) $created->json('data.share_token');
        $this->assertNotSame('', $shareToken);
        $this->assertSame(32, strlen($shareToken));

        // Category count MUST NOT include the private letter
        $afterCategories = $this->getJson('/api/v1/letters/categories')->assertOk();
        $afterCount = (int) collect($afterCategories->json('data'))
            ->firstWhere('slug', 'love-and-appreciation')['published_count'];
        $this->assertSame($beforeCount, $afterCount);

        // Random letter draws MUST NEVER return the private letter
        for ($i = 0; $i < 12; $i++) {
            $drawn = $this->getJson('/api/v1/letters/random?category=love-and-appreciation')->assertOk();
            $this->assertNotSame($publicId, $drawn->json('data.public_id'));
        }

        // Fetching without token or with wrong token returns 404 (no enumeration leak)
        $this->getJson('/api/v1/letters/'.$publicId)->assertNotFound();
        $this->getJson('/api/v1/letters/'.$publicId, ['X-Letter-Token' => 'wrong-token'])->assertNotFound();

        // Fetching with valid X-Letter-Token header returns 200 with no-store Cache-Control
        $privateFetch = $this->getJson('/api/v1/letters/'.$publicId, [
            'X-Letter-Token' => $shareToken,
        ])->assertOk()
            ->assertJsonPath('data.public_id', $publicId)
            ->assertJsonPath('data.recipient_name', 'Maya')
            ->assertJsonPath('data.is_private', true);

        $this->assertStringContainsString('no-store', (string) $privateFetch->headers->get('Cache-Control'));
    }

    public function test_send_warmth_glow_counters_increment_once_per_visitor_on_wishes_and_kindness(): void
    {
        $this->seed(Phase5DestinationsSeeder::class);

        $wishFeed = $this->getJson('/api/v1/wishes')->assertOk();
        $wishId = (string) $wishFeed->json('data.0.public_id');
        $this->assertSame(0, (int) $wishFeed->json('data.0.warmth_count'));

        // First visitor warms the wish
        $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.10'])
            ->postJson('/api/v1/wishes/'.$wishId.'/warmth')
            ->assertCreated()
            ->assertJsonPath('data.warmth_count', 1)
            ->assertJsonPath('data.already_warmed', false);

        // Same visitor tapping again does NOT double-count
        $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.10'])
            ->postJson('/api/v1/wishes/'.$wishId.'/warmth')
            ->assertOk()
            ->assertJsonPath('data.warmth_count', 1)
            ->assertJsonPath('data.already_warmed', true);

        // Second visitor warms the same wish -> count becomes 2
        $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.11'])
            ->postJson('/api/v1/wishes/'.$wishId.'/warmth')
            ->assertCreated()
            ->assertJsonPath('data.warmth_count', 2)
            ->assertJsonPath('data.already_warmed', false);

        // Verify updated warmth_count appears in public wishes listing
        $wishRow = collect($this->getJson('/api/v1/wishes')->json('data'))->firstWhere('public_id', $wishId);
        $this->assertSame(2, (int) ($wishRow['warmth_count'] ?? 0));

        // Same deduplicated warmth flow on Kindness Square notes
        $kindnessFeed = $this->getJson('/api/v1/kindness')->assertOk();
        $kindnessId = (string) $kindnessFeed->json('data.0.public_id');

        $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.20'])
            ->postJson('/api/v1/kindness/'.$kindnessId.'/warmth')
            ->assertCreated()
            ->assertJsonPath('data.warmth_count', 1)
            ->assertJsonPath('data.already_warmed', false);

        $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.20'])
            ->postJson('/api/v1/kindness/'.$kindnessId.'/warmth')
            ->assertOk()
            ->assertJsonPath('data.warmth_count', 1)
            ->assertJsonPath('data.already_warmed', true);

        $kindnessRow = collect($this->getJson('/api/v1/kindness')->json('data'))->firstWhere('public_id', $kindnessId);
        $this->assertSame(1, (int) ($kindnessRow['warmth_count'] ?? 0));
    }
}
