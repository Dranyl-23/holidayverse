<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\ContentVisibility;
use App\Enums\ModerationStatus;
use App\Http\Controllers\Controller;
use App\Models\CelebrationResolution;
use App\Services\PrivateAccessTokenService;
use App\Services\SubmitterHashService;
use App\Services\TimeService;
use App\Services\WorldConfigService;
use App\Support\ApiResponse;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class CelebrationController extends Controller
{
    public function time(TimeService $timeService, WorldConfigService $worldConfigService): JsonResponse
    {
        $config = $worldConfigService->getPublicConfig();
        $targetIso = is_string($config['new_year_target_iso'] ?? null)
            ? $config['new_year_target_iso']
            : TimeService::DEFAULT_NEW_YEAR_TARGET_ISO;

        $nowUtc = CarbonImmutable::now('UTC');
        $nowManila = $nowUtc->setTimezone(TimeService::PHILIPPINE_TIMEZONE);
        $targetUtc = CarbonImmutable::parse($targetIso)->setTimezone('UTC');
        $remainingMs = $timeService->remainingMillisecondsTo($targetIso);

        $response = ApiResponse::success([
            'timezone' => TimeService::PHILIPPINE_TIMEZONE,
            'server_utc' => $nowUtc->toIso8601String(),
            'server_epoch_ms' => (int) $nowUtc->getTimestampMs(),
            'manila_iso' => $nowManila->toIso8601String(),
            'target_manila_iso' => $targetIso,
            'target_epoch_ms' => (int) $targetUtc->getTimestampMs(),
            'remaining_ms' => $remainingMs,
            'has_arrived' => $remainingMs === 0,
        ]);

        // Authoritative time responses must never be served stale from caches
        $response->headers->set('Cache-Control', 'no-store, no-cache, must-revalidate');

        return $response;
    }

    public function resolutions(Request $request): JsonResponse
    {
        $perPage = min(30, max(5, (int) $request->query('per_page', '12')));
        $paginator = CelebrationResolution::query()
            ->publicApproved()
            ->latest('created_at')
            ->paginate($perPage);

        $items = collect($paginator->items())
            ->map(fn (CelebrationResolution $r): array => [
                'public_id' => $r->public_id,
                'content' => $r->content,
                'display_alias' => $r->display_alias,
                'created_at' => $r->created_at?->toIso8601String() ?? '',
            ])
            ->values()
            ->all();

        return ApiResponse::success($items, [
            'pagination' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ],
        ]);
    }

    public function storeResolution(
        Request $request,
        SubmitterHashService $hasher,
        PrivateAccessTokenService $tokens,
        WorldConfigService $worldConfigService,
    ): JsonResponse {
        $config = $worldConfigService->getPublicConfig();
        if (! (bool) ($config['features']['submissions_enabled'] ?? true)) {
            return ApiResponse::error('SUBMISSIONS_PAUSED', 'Public submissions are temporarily paused.', 503);
        }

        $validated = $request->validate([
            'content' => ['required', 'string', 'min:4', 'max:360'],
            'display_alias' => ['nullable', 'string', 'max:40'],
            'visibility' => ['required', 'in:private,public'],
        ]);

        $cleanContent = $hasher->sanitizePlainText((string) $validated['content']);
        if (mb_strlen($cleanContent) < 4) {
            return ApiResponse::error('VALIDATION_ERROR', 'Please enter a meaningful resolution.', 422);
        }

        $alias = isset($validated['display_alias']) && is_string($validated['display_alias'])
            ? $hasher->sanitizePlainText($validated['display_alias'])
            : null;
        if ($alias === '') {
            $alias = null;
        }

        $visibility = ContentVisibility::from((string) $validated['visibility']);
        $issued = $visibility === ContentVisibility::Private ? $tokens->issue() : null;

        // Server strictly enforces moderation_status = pending on public submissions
        $resolution = CelebrationResolution::query()->create([
            'content' => $cleanContent,
            'display_alias' => $alias,
            'visibility' => $visibility->value,
            'moderation_status' => ModerationStatus::Pending->value,
            'access_token_hash' => $issued['hash'] ?? null,
            'submitter_hash' => $hasher->hashForRequest($request),
        ]);

        return ApiResponse::success([
            'public_id' => $resolution->public_id,
            'visibility' => $visibility->value,
            'moderation_status' => ModerationStatus::Pending->value,
            'private_token' => $issued['plain'] ?? null,
            'message' => $visibility === ContentVisibility::Public
                ? 'Your 2027 resolution has been received and will appear publicly once reviewed.'
                : 'Your private 2027 resolution has been sealed. Keep your private token safe.',
        ], [], 201);
    }
}
