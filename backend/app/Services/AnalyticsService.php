<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\AnalyticsEvent;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Privacy-preserving aggregate counter service.
 * Never stores visitor IPs, user agents, cookies, or personal identifiers.
 */
class AnalyticsService
{
    public function increment(string $eventType, string $destinationId = 'global'): void
    {
        $today = CarbonImmutable::now('Asia/Manila')->toDateString();

        DB::transaction(function () use ($eventType, $destinationId, $today): void {
            $row = AnalyticsEvent::query()
                ->where('event_type', $eventType)
                ->where('destination_id', $destinationId)
                ->whereDate('event_date', $today)
                ->first();

            if ($row) {
                $row->increment('event_count');
            } else {
                AnalyticsEvent::query()->create([
                    'event_type' => $eventType,
                    'destination_id' => $destinationId,
                    'event_date' => $today,
                    'event_count' => 1,
                ]);
            }
        });
    }

    /**
     * Summarizes last 30 days of aggregate counts grouped by event_type & destination.
     *
     * @return array<string, mixed>
     */
    public function summarizeRecent(int $days = 30): array
    {
        $since = CarbonImmutable::now('Asia/Manila')->subDays($days)->toDateString();

        $byType = AnalyticsEvent::query()
            ->whereDate('event_date', '>=', $since)
            ->selectRaw('event_type, SUM(event_count) as total')
            ->groupBy('event_type')
            ->pluck('total', 'event_type')
            ->map(fn ($v): int => (int) $v)
            ->all();

        $byDestination = AnalyticsEvent::query()
            ->whereDate('event_date', '>=', $since)
            ->selectRaw('destination_id, SUM(event_count) as total')
            ->groupBy('destination_id')
            ->orderByDesc('total')
            ->pluck('total', 'destination_id')
            ->map(fn ($v): int => (int) $v)
            ->all();

        return [
            'window_days' => $days,
            'by_event_type' => (object) $byType,
            'by_destination' => (object) $byDestination,
        ];
    }
}
