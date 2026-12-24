<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Gift;
use Illuminate\Support\Collection;

final class GiftSelectionService
{
    /**
     * @return list<array{slug: string, name: string, count: int}>
     */
    public function listCategories(): array
    {
        $labels = [
            'keepsakes' => 'Winter Keepsakes',
            'prompts' => 'Kindness Prompts',
            'greetings' => 'Holiday Greetings',
            'reflections' => 'Year-End Reflections',
        ];

        $counts = Gift::query()
            ->eligible()
            ->selectRaw('category, COUNT(*) as total')
            ->groupBy('category')
            ->pluck('total', 'category')
            ->all();

        $result = [];
        foreach ($labels as $slug => $name) {
            $result[] = [
                'slug' => $slug,
                'name' => $name,
                'count' => (int) ($counts[$slug] ?? 0),
            ];
        }

        return $result;
    }

    /**
     * Weighted server-authoritative draw excluding recently drawn ULIDs with cycle-reset fallback.
     *
     * @param  list<string>  $excludePublicIds
     * @return array{gift: Gift|null, meta: array<string, string>}
     */
    public function draw(?string $category = null, array $excludePublicIds = []): array
    {
        $eligible = $this->fetchEligible($category, $excludePublicIds);
        if ($eligible->isNotEmpty()) {
            return ['gift' => $this->pickWeighted($eligible), 'meta' => []];
        }

        // Cycle reset avoiding only the immediately previous gift
        $mostRecent = isset($excludePublicIds[0]) ? [$excludePublicIds[0]] : [];
        $cycled = $this->fetchEligible($category, $mostRecent);
        if ($cycled->isNotEmpty()) {
            return ['gift' => $this->pickWeighted($cycled), 'meta' => ['selection_note' => 'cycle_reset']];
        }

        $anyInCategory = $this->fetchEligible($category, []);
        if ($anyInCategory->isNotEmpty()) {
            return ['gift' => $this->pickWeighted($anyInCategory), 'meta' => ['selection_note' => 'cycle_reset']];
        }

        if ($category !== null) {
            $fallback = $this->fetchEligible(null, $excludePublicIds);
            if ($fallback->isEmpty()) {
                $fallback = $this->fetchEligible(null, []);
            }
            if ($fallback->isNotEmpty()) {
                return ['gift' => $this->pickWeighted($fallback), 'meta' => ['fallback' => 'any_category']];
            }
        }

        return ['gift' => null, 'meta' => ['selection_note' => 'empty_catalog']];
    }

    /**
     * @param  list<string>  $excludePublicIds
     * @return Collection<int, Gift>
     */
    private function fetchEligible(?string $category, array $excludePublicIds): Collection
    {
        $query = Gift::query()->eligible();

        if ($category !== null && $category !== '') {
            $query->where('category', $category);
        }

        if ($excludePublicIds !== []) {
            $query->whereNotIn('public_id', $excludePublicIds);
        }

        return $query->get();
    }

    /**
     * @param  Collection<int, Gift>  $gifts
     */
    private function pickWeighted(Collection $gifts): Gift
    {
        $totalWeight = max(1, (int) $gifts->sum(fn (Gift $g): int => max(1, $g->weight)));
        $roll = random_int(1, $totalWeight);
        $cursor = 0;

        foreach ($gifts as $gift) {
            $cursor += max(1, $gift->weight);
            if ($roll <= $cursor) {
                return $gift;
            }
        }

        /** @var Gift $first */
        $first = $gifts->first();

        return $first;
    }
}
