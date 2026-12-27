<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Letter;
use App\Models\LetterCategory;
use Illuminate\Support\Collection;

final class LetterSelectionService
{
    /**
     * @return list<array{slug: string, name: string, description: string, published_count: int}>
     */
    public function listActiveCategories(): array
    {
        /** @var Collection<int, LetterCategory> $categories */
        $categories = LetterCategory::query()
            ->active()
            ->withCount('publishedLetters')
            ->get();

        return $categories
            ->map(fn (LetterCategory $cat): array => [
                'slug' => $cat->slug,
                'name' => $cat->name,
                'description' => $cat->description,
                'published_count' => (int) ($cat->published_letters_count ?? 0),
            ])
            ->values()
            ->all();
    }

    /**
     * Server-authoritative random letter selection with category filtering,
     * recent-view exclusion, cycle reset, and empty-category fallback.
     *
     * @param  list<string>  $excludePublicIds
     * @return array{letter: Letter|null, meta: array<string, string>}
     */
    public function selectRandom(?string $categorySlug = null, array $excludePublicIds = []): array
    {
        $category = null;
        if ($categorySlug !== null) {
            $category = LetterCategory::query()
                ->active()
                ->where('slug', $categorySlug)
                ->first();
        }

        // 1. Primary query: requested category (if valid) excluding recently viewed IDs
        $primary = $this->pickRandomPublished($category?->id, $excludePublicIds);
        if ($primary !== null) {
            return ['letter' => $primary, 'meta' => []];
        }

        // 2. Cycle reset within the same category: avoid immediate back-to-back repeat only
        if ($category !== null) {
            $mostRecentOnly = isset($excludePublicIds[0]) ? [$excludePublicIds[0]] : [];
            $cyclePick = $this->pickRandomPublished($category->id, $mostRecentOnly);
            if ($cyclePick !== null) {
                return [
                    'letter' => $cyclePick,
                    'meta' => ['selection_note' => 'cycle_reset'],
                ];
            }

            // If category has strictly 1 published letter total, return it cleanly on cycle reset
            $singleInCategory = $this->pickRandomPublished($category->id, []);
            if ($singleInCategory !== null) {
                return [
                    'letter' => $singleInCategory,
                    'meta' => ['selection_note' => 'cycle_reset'],
                ];
            }

            // 3. Category has zero published letters overall -> graceful fallback across all published letters
            $fallback = $this->pickRandomPublished(null, $excludePublicIds)
                ?? $this->pickRandomPublished(null, $mostRecentOnly)
                ?? $this->pickRandomPublished(null, []);

            if ($fallback !== null) {
                return [
                    'letter' => $fallback,
                    'meta' => ['fallback' => 'any_category'],
                ];
            }

            return [
                'letter' => null,
                'meta' => ['selection_note' => 'empty_catalog'],
            ];
        }

        // Global cycle reset when all published letters were seen
        $mostRecentOnly = isset($excludePublicIds[0]) ? [$excludePublicIds[0]] : [];
        $globalCycle = $this->pickRandomPublished(null, $mostRecentOnly)
            ?? $this->pickRandomPublished(null, []);

        if ($globalCycle !== null) {
            return [
                'letter' => $globalCycle,
                'meta' => ['selection_note' => 'cycle_reset'],
            ];
        }

        return [
            'letter' => null,
            'meta' => ['selection_note' => 'empty_catalog'],
        ];
    }

    public function findPublishedByPublicId(string $publicId, ?string $shareToken = null): ?Letter
    {
        $normalized = strtoupper(trim($publicId));
        if (preg_match('/^[0-9A-HJKMNP-TV-Z]{26}$/', $normalized) !== 1) {
            return null;
        }

        $letter = Letter::query()
            ->published()
            ->with('category')
            ->where('public_id', $normalized)
            ->first();

        if ($letter === null) {
            return null;
        }

        if ($letter->is_private) {
            $token = is_string($shareToken) ? trim($shareToken) : '';
            $expectedHash = is_string($letter->private_token_hash) ? $letter->private_token_hash : '';
            if ($token === '' || $expectedHash === '' || ! hash_equals($expectedHash, hash('sha256', $token))) {
                return null;
            }
        }

        return $letter;
    }

    /**
     * @param  list<string>  $excludePublicIds
     */
    private function pickRandomPublished(?int $categoryId, array $excludePublicIds): ?Letter
    {
        $query = Letter::query()->publiclyDiscoverable()->with('category');

        if ($categoryId !== null) {
            $query->where('category_id', $categoryId);
        }

        if ($excludePublicIds !== []) {
            $query->whereNotIn('public_id', $excludePublicIds);
        }

        return $query->inRandomOrder()->first();
    }
}
