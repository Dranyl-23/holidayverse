<?php

declare(strict_types=1);

namespace App\Support;

use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;

final class ApiResponse
{
    /**
     * @param  array<string, mixed>  $meta
     */
    public static function success(mixed $data, array $meta = [], int $status = 200): JsonResponse
    {
        return response()->json([
            'data' => $data,
            'meta' => array_merge([
                'timestamp_utc' => CarbonImmutable::now('UTC')->toIso8601String(),
            ], $meta),
        ], $status);
    }

    /**
     * @param  array<string, list<string>>|null  $details
     */
    public static function error(
        string $code,
        string $message,
        int $status = 400,
        ?array $details = null,
    ): JsonResponse {
        $error = [
            'code' => $code,
            'message' => $message,
        ];

        if ($details !== null && $details !== []) {
            $error['details'] = $details;
        }

        return response()->json([
            'data' => null,
            'meta' => [
                'timestamp_utc' => CarbonImmutable::now('UTC')->toIso8601String(),
            ],
            'error' => $error,
        ], $status);
    }
}
