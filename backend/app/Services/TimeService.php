<?php

declare(strict_types=1);

namespace App\Services;

use Carbon\CarbonImmutable;

final class TimeService
{
    public const PHILIPPINE_TIMEZONE = 'Asia/Manila';

    public const DEFAULT_NEW_YEAR_TARGET_ISO = '2027-01-01T00:00:00+08:00';

    /**
     * @return array{timezone: string, server_time_utc: string, server_time_manila: string}
     */
    public function currentServerSnapshot(): array
    {
        $nowUtc = CarbonImmutable::now('UTC');
        $nowManila = $nowUtc->setTimezone(self::PHILIPPINE_TIMEZONE);

        return [
            'timezone' => self::PHILIPPINE_TIMEZONE,
            'server_time_utc' => $nowUtc->toIso8601String(),
            'server_time_manila' => $nowManila->toIso8601String(),
        ];
    }

    public function remainingMillisecondsTo(string $targetIso): int
    {
        $now = CarbonImmutable::now('UTC');
        $target = CarbonImmutable::parse($targetIso)->setTimezone('UTC');
        $diffMs = (int) round(($target->getTimestampMs() - $now->getTimestampMs()));

        return max(0, $diffMs);
    }
}
