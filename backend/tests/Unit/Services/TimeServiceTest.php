<?php

declare(strict_types=1);

namespace Tests\Unit\Services;

use App\Services\TimeService;
use Carbon\CarbonImmutable;
use Tests\TestCase;

final class TimeServiceTest extends TestCase
{
    public function test_current_server_snapshot_uses_philippine_timezone(): void
    {
        $service = new TimeService;
        $snapshot = $service->currentServerSnapshot();

        $this->assertSame('Asia/Manila', $snapshot['timezone']);
        $this->assertStringEndsWith('+08:00', $snapshot['server_time_manila']);
        $this->assertStringEndsWith('+00:00', $snapshot['server_time_utc']);
    }

    public function test_remaining_milliseconds_clamps_past_targets_to_zero(): void
    {
        CarbonImmutable::setTestNow(CarbonImmutable::parse('2027-01-01T00:05:00+08:00'));

        try {
            $service = new TimeService;
            $this->assertSame(0, $service->remainingMillisecondsTo(TimeService::DEFAULT_NEW_YEAR_TARGET_ISO));
        } finally {
            CarbonImmutable::setTestNow();
        }
    }

    public function test_remaining_milliseconds_calculates_exact_future_difference(): void
    {
        CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-31T23:59:50+08:00'));

        try {
            $service = new TimeService;
            $this->assertSame(10_000, $service->remainingMillisecondsTo(TimeService::DEFAULT_NEW_YEAR_TARGET_ISO));
        } finally {
            CarbonImmutable::setTestNow();
        }
    }
}
