<?php

declare(strict_types=1);

namespace App\Services;

use Carbon\CarbonImmutable;
use Illuminate\Http\Request;

/**
 * Generates daily-rotating salted hashes of visitor IPs for abuse prevention
 * without storing plaintext IP addresses or enabling long-term cross-day tracking.
 */
final class SubmitterHashService
{
    public function hashForRequest(Request $request): string
    {
        $ip = $request->ip() ?? 'unknown';
        $daySalt = CarbonImmutable::now('UTC')->format('Y-m-d');
        $appKey = (string) config('app.key', 'holidayverse');

        return hash_hmac('sha256', $ip.'|'.$daySalt, $appKey);
    }

    public function sanitizePlainText(string $input): string
    {
        // Strip HTML tags and control characters except newlines/tabs
        $stripped = strip_tags($input);
        $clean = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $stripped) ?? $stripped;

        return trim($clean);
    }
}
