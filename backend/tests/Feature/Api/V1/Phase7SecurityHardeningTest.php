<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use App\Enums\AdminRole;
use App\Enums\ModerationStatus;
use App\Models\ContentReport;
use App\Models\KindnessMessage;
use App\Models\User;
use App\Models\Wish;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

final class Phase7SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_owasp_security_headers_and_no_store_on_sensitive_routes(): void
    {
        $publicRes = $this->getJson('/api/v1/health')->assertOk();
        $publicRes->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'DENY')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
            ->assertHeader('X-Permitted-Cross-Domain-Policies', 'none')
            ->assertHeader('Cross-Origin-Resource-Policy', 'same-origin');

        // Admin route must strictly prohibit proxy/browser caching
        $admin = User::query()->where('role', AdminRole::SuperAdmin->value)->firstOrFail();
        Sanctum::actingAs($admin);
        $adminRes = $this->getJson('/api/v1/admin/me')->assertOk();
        $this->assertStringContainsString('no-store', (string) $adminRes->headers->get('Cache-Control'));
        $this->assertStringContainsString('private', (string) $adminRes->headers->get('Cache-Control'));

        // Private wish lookup must also strictly prohibit caching
        $wishRes = $this->postJson('/api/v1/wishes', [
            'content' => 'Private cache-control verification wish.',
            'visibility' => 'private',
        ])->assertCreated();

        $privateRes = $this->getJson('/api/v1/wishes/private/'.$wishRes->json('data.public_id'), [
            'X-Private-Token' => (string) $wishRes->json('data.private_token'),
        ])->assertOk();
        $this->assertStringContainsString('no-store', (string) $privateRes->headers->get('Cache-Control'));
        $this->assertStringContainsString('private', (string) $privateRes->headers->get('Cache-Control'));
    }

    public function test_pagination_limits_and_sql_injection_filter_inputs_are_bounded_and_safe(): void
    {
        // Excessive per_page values must be clamped strictly to server caps
        $this->getJson('/api/v1/wishes?per_page=999999')
            ->assertOk()
            ->assertJsonPath('meta.pagination.per_page', 36);

        $this->getJson('/api/v1/kindness?per_page=999999')
            ->assertOk()
            ->assertJsonPath('meta.pagination.per_page', 30);

        $this->getJson('/api/v1/memories?per_page=999999')
            ->assertOk()
            ->assertJsonPath('meta.pagination.per_page', 24);

        $this->getJson('/api/v1/celebrations/resolutions?per_page=999999')
            ->assertOk()
            ->assertJsonPath('meta.pagination.per_page', 30);

        // SQL injection attempts in category & search query strings must never cause 500s or leak drafts
        $this->getJson("/api/v1/letters/random?category=' OR 1=1--")->assertStatus(422);

        $admin = User::query()->where('role', AdminRole::SuperAdmin->value)->firstOrFail();
        Sanctum::actingAs($admin);
        $this->getJson('/api/v1/admin/letters?search=%25%27%20OR%20%271%27%3D%271')
            ->assertOk()
            ->assertJsonCount(0, 'data');

        $this->getJson('/api/v1/admin/audit-logs?per_page=999999')
            ->assertOk()
            ->assertJsonPath('meta.pagination.per_page', 50);
    }

    public function test_malicious_php_polyglot_and_oversized_uploads_are_rejected(): void
    {
        $phpDisguisedAsJpg = UploadedFile::fake()->createWithContent(
            'shell.jpg',
            '<?php system($_GET["cmd"]); ?>',
        );

        $phpRes = $this->post('/api/v1/memories', [
            'entry_type' => 'scrapbook',
            'title' => 'Polyglot Attack Test',
            'body' => 'Attempting to upload PHP disguised as JPEG.',
            'visibility' => 'public',
            'photo' => $phpDisguisedAsJpg,
        ], ['Accept' => 'application/json']);

        $this->assertContains($phpRes->getStatusCode(), [422, 503]);

        // Oversized upload (> 5 MB) must fail validation with 422
        $oversized = UploadedFile::fake()->create('huge.jpg', 5500, 'image/jpeg');
        $sizeRes = $this->post('/api/v1/memories', [
            'entry_type' => 'scrapbook',
            'title' => 'Oversized Photo Test',
            'body' => 'Attempting to exceed 5MB upload limit.',
            'visibility' => 'public',
            'photo' => $oversized,
        ], ['Accept' => 'application/json']);

        $sizeRes->assertStatus(422);
    }

    public function test_moderation_queue_batches_report_target_lookups_without_n_plus_one(): void
    {
        $moderator = User::query()->where('role', AdminRole::Moderator->value)->firstOrFail();
        $wishes = Wish::query()->publicApproved()->limit(5)->get();
        $notes = KindnessMessage::query()->approved()->limit(4)->get();

        // Create 12 open reports across multiple public items
        $idx = 0;
        foreach ($wishes as $w) {
            for ($j = 0; $j < 2; $j++) {
                ContentReport::query()->create([
                    'reportable_type' => 'wish',
                    'reportable_id' => $w->id,
                    'reason_code' => 'spam',
                    'status' => 'open',
                    'reporter_hash' => hash('sha256', 'batch-test-'.(++$idx)),
                ]);
            }
        }
        foreach ($notes->take(2) as $k) {
            ContentReport::query()->create([
                'reportable_type' => 'kindness',
                'reportable_id' => $k->id,
                'reason_code' => 'inappropriate',
                'status' => 'open',
                'reporter_hash' => hash('sha256', 'batch-test-'.(++$idx)),
            ]);
        }

        Sanctum::actingAs($moderator);
        DB::enableQueryLog();
        DB::flushQueryLog();

        $res = $this->getJson('/api/v1/admin/moderation/queue?type=report')->assertOk();
        $queries = DB::getQueryLog();
        DB::disableQueryLog();

        $this->assertGreaterThanOrEqual(12, count($res->json('data.reports')));
        // 1 query for open reports + at most 1 batch query per distinct target type (wish, kindness)
        // Must stay strictly bounded (<= 6 total queries, never 12+ N+1 queries)
        $this->assertLessThanOrEqual(6, count($queries));
    }

    public function test_mass_assignment_cannot_inject_approval_or_report_counts_on_public_ugc(): void
    {
        $res = $this->postJson('/api/v1/celebrations/resolutions', [
            'content' => 'Wishing peace and bright days for 2027.',
            'visibility' => 'public',
            'moderation_status' => 'approved',
            'moderated_by' => 1,
        ])->assertCreated();

        $this->assertSame(ModerationStatus::Pending->value, $res->json('data.moderation_status'));
    }

    public function test_unauthenticated_api_admin_route_returns_401_even_without_json_accept_header(): void
    {
        // Plain curl or direct browser visits sending Accept: */* must receive 401 JSON (never 500 Route [login] not defined)
        $res = $this->get('/api/v1/admin/me', ['Accept' => '*/*']);

        $res->assertStatus(401)
            ->assertJsonPath('error.code', 'UNAUTHENTICATED');
    }
}
