<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\WorldConfigService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

final class WorldConfigController extends Controller
{
    public function __invoke(WorldConfigService $worldConfigService): JsonResponse
    {
        return ApiResponse::success($worldConfigService->getPublicConfig());
    }
}
