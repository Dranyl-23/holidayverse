<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use App\Enums\LetterStatus;
use App\Models\Letter;
use App\Models\LetterCategory;
use Database\Seeders\LettersSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class LettersApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_categories_endpoint_returns_all_eight_curated_categories_with_published_counts(): void
    {
        $this->seed(LettersSeeder::class);

        // Add an unpublished draft letter — must NEVER inflate published_count
        $tired = LetterCategory::query()->where('slug', 'for-the-tired')->firstOrFail();
        Letter::query()->create([
            'category_id' => $tired->id,
            'title' => 'Internal Draft Note',
            'body' => 'Should never be counted or exposed publicly.',
            'tags' => ['draft'],
            'status' => LetterStatus::Draft->value,
        ]);

        $response = $this->getJson('/api/v1/letters/categories');

        $response
            ->assertOk()
            ->assertJsonCount(8, 'data')
            ->assertJsonPath('data.0.slug', 'for-the-tired')
            ->assertJsonPath('data.0.published_count', 3);
    }

    public function test_random_selection_respects_category_exclusions_and_cycle_reset(): void
    {
        $this->seed(LettersSeeder::class);

        $seen = [];
        for ($i = 0; $i < 3; $i++) {
            $query = http_build_query([
                'category' => 'for-the-tired',
                'exclude' => implode(',', $seen),
            ]);

            $res = $this->getJson('/api/v1/letters/random?'.$query)->assertOk();
            $publicId = $res->json('data.public_id');

            $this->assertIsString($publicId);
            $this->assertSame('for-the-tired', $res->json('data.category.slug'));
            $this->assertNotContains($publicId, $seen);
            $this->assertArrayNotHasKey('id', $res->json('data'));

            array_unshift($seen, $publicId);
        }

        // All 3 letters in 'for-the-tired' are now excluded -> must trigger cycle_reset
        // and avoid repeating the immediately previous letter ($seen[0])
        $cycleQuery = http_build_query([
            'category' => 'for-the-tired',
            'exclude' => implode(',', $seen),
        ]);
        $cycleRes = $this->getJson('/api/v1/letters/random?'.$cycleQuery)->assertOk();

        $this->assertSame('for-the-tired', $cycleRes->json('data.category.slug'));
        $this->assertSame('cycle_reset', $cycleRes->json('meta.selection_note'));
        $this->assertNotSame($seen[0], $cycleRes->json('data.public_id'));
    }

    public function test_random_selection_falls_back_cleanly_when_category_has_no_published_letters(): void
    {
        $this->seed(LettersSeeder::class);

        // Archive all letters in 'for-the-dreamers'
        $dreamers = LetterCategory::query()->where('slug', 'for-the-dreamers')->firstOrFail();
        Letter::query()
            ->where('category_id', $dreamers->id)
            ->update(['status' => LetterStatus::Archived->value]);

        $res = $this->getJson('/api/v1/letters/random?category=for-the-dreamers')->assertOk();

        $this->assertNotNull($res->json('data.public_id'));
        $this->assertNotSame('for-the-dreamers', $res->json('data.category.slug'));
        $this->assertSame('any_category', $res->json('meta.fallback'));
    }

    public function test_random_selection_returns_explicit_empty_catalog_when_no_published_letters_exist(): void
    {
        $res = $this->getJson('/api/v1/letters/random')->assertOk();

        $this->assertNull($res->json('data'));
        $this->assertSame('empty_catalog', $res->json('meta.selection_note'));
    }

    public function test_public_share_endpoint_serves_published_letter_only_and_hides_drafts(): void
    {
        $this->seed(LettersSeeder::class);

        $published = Letter::query()->published()->firstOrFail();

        $this->getJson('/api/v1/letters/'.$published->public_id)
            ->assertOk()
            ->assertJsonPath('data.public_id', $published->public_id)
            ->assertJsonMissingPath('data.id');

        $draft = Letter::query()->create([
            'category_id' => $published->category_id,
            'title' => 'Unpublished Draft',
            'body' => 'Private draft text.',
            'tags' => [],
            'status' => LetterStatus::Draft->value,
        ]);

        $this->getJson('/api/v1/letters/'.$draft->public_id)
            ->assertNotFound()
            ->assertJsonPath('error.code', 'LETTER_NOT_FOUND');

        $this->getJson('/api/v1/letters/invalid-id-format')
            ->assertNotFound()
            ->assertJsonPath('error.code', 'LETTER_NOT_FOUND');
    }
}
