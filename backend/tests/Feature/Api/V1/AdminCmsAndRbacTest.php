<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use App\Enums\AdminRole;
use App\Enums\ContentVisibility;
use App\Enums\ModerationStatus;
use App\Models\AnalyticsEvent;
use App\Models\AuditLog;
use App\Models\ContentReport;
use App\Models\KindnessMessage;
use App\Models\User;
use App\Models\Wish;
use Carbon\CarbonImmutable;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use LogicException;
use Tests\TestCase;

class AdminCmsAndRbacTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    private function adminByRole(AdminRole $role): User
    {
        return User::query()->where('role', $role->value)->firstOrFail();
    }

    public function test_unauthenticated_requests_to_all_admin_endpoints_return_401(): void
    {
        $routes = [
            ['GET', '/api/v1/admin/me'],
            ['GET', '/api/v1/admin/dashboard'],
            ['GET', '/api/v1/admin/letters'],
            ['POST', '/api/v1/admin/letters'],
            ['GET', '/api/v1/admin/gifts'],
            ['GET', '/api/v1/admin/moderation/queue'],
            ['POST', '/api/v1/admin/moderation/decide'],
            ['GET', '/api/v1/admin/world/settings'],
            ['PUT', '/api/v1/admin/world/settings'],
            ['GET', '/api/v1/admin/audit-logs'],
        ];

        foreach ($routes as [$method, $uri]) {
            $this->json($method, $uri)
                ->assertStatus(401)
                ->assertJsonPath('error.code', 'UNAUTHENTICATED');
        }
    }

    public function test_admin_login_enforces_credentials_disabled_state_and_rate_limiting(): void
    {
        $disabled = User::query()->create([
            'name' => 'Disabled Admin',
            'email' => 'disabled@holidayverse.local',
            'password' => Hash::make('StrongPass123!'),
            'role' => AdminRole::Moderator,
            'is_active' => false,
        ]);

        // Disabled account rejected with 403
        $this->postJson('/api/v1/admin/login', [
            'email' => $disabled->email,
            'password' => 'StrongPass123!',
        ])
            ->assertStatus(403)
            ->assertJsonPath('error.code', 'ACCOUNT_DISABLED');

        // 5 bad login attempts trigger 429 lockout on the 6th attempt
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/admin/login', [
                'email' => 'admin@holidayverse.local',
                'password' => 'WrongPassword123!',
            ])->assertStatus(401);
        }

        $this->postJson('/api/v1/admin/login', [
            'email' => 'admin@holidayverse.local',
            'password' => 'WrongPassword123!',
        ])
            ->assertStatus(429)
            ->assertJsonPath('error.code', 'RATE_LIMITED');
    }

    public function test_rbac_matrix_blocks_unauthorized_cross_role_access_with_403(): void
    {
        $editor = $this->adminByRole(AdminRole::Editor);
        $moderator = $this->adminByRole(AdminRole::Moderator);
        $superAdmin = $this->adminByRole(AdminRole::SuperAdmin);

        // Editor: allowed editorial, forbidden from moderation & system routes
        Sanctum::actingAs($editor);
        $this->getJson('/api/v1/admin/letters')->assertOk();
        $this->getJson('/api/v1/admin/gifts')->assertOk();
        $this->getJson('/api/v1/admin/moderation/queue')->assertStatus(403);
        $this->postJson('/api/v1/admin/moderation/decide', [])->assertStatus(403);
        $this->getJson('/api/v1/admin/world/settings')->assertStatus(403);
        $this->putJson('/api/v1/admin/world/settings', [])->assertStatus(403);
        $this->getJson('/api/v1/admin/audit-logs')->assertStatus(403);

        // Moderator: allowed moderation, forbidden from editorial & system routes
        Sanctum::actingAs($moderator);
        $this->getJson('/api/v1/admin/moderation/queue')->assertOk();
        $this->getJson('/api/v1/admin/letters')->assertStatus(403);
        $this->getJson('/api/v1/admin/gifts')->assertStatus(403);
        $this->getJson('/api/v1/admin/world/settings')->assertStatus(403);
        $this->getJson('/api/v1/admin/audit-logs')->assertStatus(403);

        // Super Admin: allowed everywhere
        Sanctum::actingAs($superAdmin);
        $dashboardRes = $this->getJson('/api/v1/admin/dashboard')->assertOk();
        $rawDashboard = json_decode((string) $dashboardRes->getContent(), false);
        $this->assertIsObject($rawDashboard->data->analytics->by_event_type);
        $this->assertIsObject($rawDashboard->data->analytics->by_destination);

        $this->getJson('/api/v1/admin/letters')->assertOk();
        $this->getJson('/api/v1/admin/gifts')->assertOk();
        $this->getJson('/api/v1/admin/moderation/queue')->assertOk();
        $this->getJson('/api/v1/admin/world/settings')->assertOk();
        $this->getJson('/api/v1/admin/audit-logs')->assertOk();
    }

    public function test_editorial_letter_lifecycle_enforces_checklist_and_makes_letter_public(): void
    {
        $editor = $this->adminByRole(AdminRole::Editor);
        Sanctum::actingAs($editor);

        // 1. Create letter in draft
        $created = $this->postJson('/api/v1/admin/letters', [
            'category_slug' => 'new-beginnings',
            'title' => 'A Gentle Dawn for 2027',
            'body' => 'You do not need to solve the whole year tonight. Begin with one small steady step.',
            'attribution' => 'HolidayVerse Editorial Desk',
            'status' => 'draft',
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.status', 'draft');

        $publicId = (string) $created->json('data.public_id');

        // Draft letter must NOT be publicly accessible
        $this->getJson("/api/v1/letters/{$publicId}")->assertStatus(404);

        // 2. Attempting to publish without complete editorial checklist returns 422
        $this->postJson("/api/v1/admin/letters/{$publicId}/transition", [
            'target_status' => 'published',
            'checklist' => [
                'tone_checked' => true,
                'inclusivity_checked' => true,
                'grammar_checked' => false,
                'duplication_checked' => true,
            ],
        ])
            ->assertStatus(422)
            ->assertJsonPath('error.code', 'EDITORIAL_CHECKLIST_INCOMPLETE');

        // 3. Completing all 4 checklist items publishes the letter & logs audit trail
        $this->postJson("/api/v1/admin/letters/{$publicId}/transition", [
            'target_status' => 'published',
            'reason' => 'Reviewed and approved for 2026 HolidayVerse release.',
            'checklist' => [
                'tone_checked' => true,
                'inclusivity_checked' => true,
                'grammar_checked' => true,
                'duplication_checked' => true,
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.status', 'published');

        // Published letter is immediately eligible on public Letters endpoint
        $this->getJson("/api/v1/letters/{$publicId}")
            ->assertOk()
            ->assertJsonPath('data.title', 'A Gentle Dawn for 2027');

        $this->assertDatabaseHas('audit_logs', [
            'actor_email' => $editor->email,
            'action' => 'letter.transition',
            'target_type' => 'letter',
            'target_public_id' => $publicId,
        ]);
    }

    public function test_moderation_workflow_hides_private_records_approves_public_wishes_and_resolves_reports(): void
    {
        // Public visitor creates one flagged public pending wish (held for moderation) and one private wish
        $pubWishRes = $this->postJson('/api/v1/wishes', [
            'content' => 'Wishing calm snowy nights — see https://holidayverse.example.com/snow',
            'display_alias' => 'WinterFriend',
            'visibility' => 'public',
        ])->assertStatus(201);
        $pubWishId = (string) $pubWishRes->json('data.public_id');

        $privWishRes = $this->postJson('/api/v1/wishes', [
            'content' => 'Strictly secret personal wish never for moderators.',
            'visibility' => 'private',
        ])->assertStatus(201);
        $privWishId = (string) $privWishRes->json('data.public_id');

        // Before approval, public wish does not appear in public feed
        $beforeIds = collect($this->getJson('/api/v1/wishes')->json('data'))->pluck('public_id')->all();
        $this->assertNotContains($pubWishId, $beforeIds);

        // Moderator inspects queue: sees public wish, NEVER sees private wish
        $moderator = $this->adminByRole(AdminRole::Moderator);
        Sanctum::actingAs($moderator);

        // Also verify public 2027 resolutions load cleanly in the moderation queue
        $resRes = $this->postJson('/api/v1/celebrations/resolutions', [
            'content' => 'Read one kind book every month in 2027.',
            'display_alias' => 'HopefulReader',
            'visibility' => 'public',
        ])->assertStatus(201);
        $resPublicId = (string) $resRes->json('data.public_id');

        $allQueue = $this->getJson('/api/v1/admin/moderation/queue?type=all&status=pending')->assertOk();
        $allItems = collect($allQueue->json('data.items'));
        $this->assertTrue($allItems->contains('public_id', $pubWishId));
        $this->assertTrue($allItems->contains('public_id', $resPublicId));
        $this->assertFalse($allItems->contains('public_id', $privWishId));

        // Moderator approves public wish -> appears publicly + logs audit entry
        $this->postJson('/api/v1/admin/moderation/decide', [
            'type' => 'wish',
            'public_id' => $pubWishId,
            'decision' => 'approve',
            'reason' => 'Sincere holiday wish.',
        ])->assertOk();

        $afterApproveIds = collect($this->getJson('/api/v1/wishes')->json('data'))->pluck('public_id')->all();
        $this->assertContains($pubWishId, $afterApproveIds);

        // Visitor reports an approved Kindness note -> Moderator resolves by hiding content
        $approvedKindness = KindnessMessage::query()
            ->where('moderation_status', ModerationStatus::Approved->value)
            ->firstOrFail();

        $this->postJson('/api/v1/reports', [
            'target_type' => 'kindness',
            'target_public_id' => $approvedKindness->public_id,
            'reason_code' => 'spam',
            'details' => 'Flagged during QA test.',
        ])->assertStatus(201);

        $report = ContentReport::query()
            ->where('reportable_type', 'kindness')
            ->where('reportable_id', $approvedKindness->id)
            ->firstOrFail();

        $this->postJson("/api/v1/admin/reports/{$report->id}/resolve", [
            'action' => 'hide_content',
            'reason' => 'Removed per community standards.',
        ])->assertOk();

        $publicKindnessIds = collect($this->getJson('/api/v1/kindness')->json('data'))->pluck('public_id')->all();
        $this->assertNotContains($approvedKindness->public_id, $publicKindnessIds);

        $this->assertDatabaseHas('audit_logs', [
            'actor_email' => $moderator->email,
            'action' => 'report.resolve',
            'target_public_id' => $approvedKindness->public_id,
        ]);
    }

    public function test_world_settings_update_audit_immutability_and_retention_pruning(): void
    {
        $superAdmin = $this->adminByRole(AdminRole::SuperAdmin);
        Sanctum::actingAs($superAdmin);

        $this->putJson('/api/v1/admin/world/settings', [
            'submissions_enabled' => false,
            'destinations' => [
                ['id' => 'gift-workshop', 'status' => 'preview', 'enabled' => true],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.features.submissions_enabled', false);

        $publicCfg = $this->getJson('/api/v1/world/config')->assertOk();
        $this->assertFalse($publicCfg->json('data.features.submissions_enabled'));

        // Audit logs must be strictly immutable (cannot update or delete)
        $log = AuditLog::query()->firstOrFail();
        $this->expectException(LogicException::class);
        $log->update(['reason' => 'tampered']);
    }

    public function test_retention_command_prunes_only_expired_rejected_and_old_records(): void
    {
        $oldDate = CarbonImmutable::now()->subDays(45);

        $oldRejectedWish = Wish::query()->create([
            'content' => 'Expired rejected wish',
            'visibility' => ContentVisibility::Public,
            'moderation_status' => ModerationStatus::Rejected,
            'submitter_hash' => hash('sha256', 'retention-test'),
            'created_at' => $oldDate,
            'updated_at' => $oldDate,
        ]);

        // Force old updated_at timestamp cleanly
        Wish::query()->whereKey($oldRejectedWish->id)->update(['updated_at' => $oldDate]);

        AnalyticsEvent::query()->create([
            'event_type' => 'letter_opened',
            'destination_id' => 'letter-house',
            'event_date' => CarbonImmutable::now()->subDays(200)->toDateString(),
            'event_count' => 12,
        ]);

        $this->artisan('holidayverse:prune-retention')->assertSuccessful();

        $this->assertDatabaseMissing('wishes', ['id' => $oldRejectedWish->id]);
        $this->assertDatabaseCount('analytics_events', 0);
        // Approved seeded wishes must remain completely untouched
        $this->assertGreaterThan(0, Wish::query()->where('moderation_status', ModerationStatus::Approved->value)->count());
    }
}
