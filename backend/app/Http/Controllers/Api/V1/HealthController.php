<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\TimeService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

final class HealthController extends Controller
{
    public function __invoke(TimeService $timeService): JsonResponse
    {
        $dbConnected = true;

        try {
            DB::select('SELECT 1');
        } catch (Throwable $e) {
            $dbConnected = false;
            Log::error('health.database_unavailable', [
                'exception' => $e::class,
            ]);
        }

        $snapshot = $timeService->currentServerSnapshot();

        return ApiResponse::success([
            'status' => $dbConnected ? 'ok' : 'degraded',
            'database' => $dbConnected ? 'connected' : 'unavailable',
            'timezone' => $snapshot['timezone'],
            'server_time_utc' => $snapshot['server_time_utc'],
            'server_time_manila' => $snapshot['server_time_manila'],
        ], [], $dbConnected ? 200 : 503);
    }
}
