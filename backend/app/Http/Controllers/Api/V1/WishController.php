<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\ContentVisibility;
use App\Enums\ModerationStatus;
use App\Http\Controllers\Controller;
use App\Models\Wish;
use App\Services\PrivateAccessTokenService;
use App\Services\SubmitterHashService;
use App\Services\WorldConfigService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class WishController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $perPage = min(36, max(6, (int) $request->query('per_page', '18')));
        $paginator = Wish::query()
            ->publicApproved()
            ->latest('created_at')
            ->paginate($perPage);

        $items = collect($paginator->items())
            ->map(fn (Wish $w): array => [
                'public_id' => $w->public_id,
                'content' => $w->content,
                'display_alias' => $w->display_alias,
                'created_at' => $w->created_at?->toIso8601String() ?? '',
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

    public function store(
        Request $request,
        SubmitterHashService $hasher,
        PrivateAccessTokenService $tokens,
        WorldConfigService $worldConfigService,
    ): JsonResponse {
        $config = $worldConfigService->getPublicConfig();
        if (! (bool) ($config['features']['submissions_enabled'] ?? true)) {
            return ApiResponse::error('SUBMISSIONS_PAUSED', 'Wish submissions are temporarily paused.', 503);
        }

        $validated = $request->validate([
            'content' => ['required', 'string', 'min:4', 'max:500'],
            'display_alias' => ['nullable', 'string', 'max:40'],
            'visibility' => ['required', 'in:private,public'],
        ]);

        $cleanContent = $hasher->sanitizePlainText((string) $validated['content']);
        if (mb_strlen($cleanContent) < 4) {
            return ApiResponse::error('VALIDATION_ERROR', 'Please write a wish of at least 4 characters.', 422);
        }

        $alias = isset($validated['display_alias']) && is_string($validated['display_alias'])
            ? $hasher->sanitizePlainText($validated['display_alias'])
            : null;
        if ($alias === '') {
            $alias = null;
        }

        $visibility = ContentVisibility::from((string) $validated['visibility']);
        $issued = $visibility === ContentVisibility::Private ? $tokens->issue() : null;

        // Server unconditionally ignores any client-submitted approval flags
        $wish = Wish::query()->create([
            'content' => $cleanContent,
            'display_alias' => $alias,
            'visibility' => $visibility->value,
            'moderation_status' => ModerationStatus::Pending->value,
            'access_token_hash' => $issued['hash'] ?? null,
            'submitter_hash' => $hasher->hashForRequest($request),
        ]);

        return ApiResponse::success([
            'public_id' => $wish->public_id,
            'visibility' => $visibility->value,
            'moderation_status' => ModerationStatus::Pending->value,
            'private_token' => $issued['plain'] ?? null,
            'message' => $visibility === ContentVisibility::Public
                ? 'Your wish has been placed in the garden queue and will glow publicly once approved.'
                : 'Your private wish has been sealed safely. Save your one-time private token to revisit it.',
        ], [], 201);
    }

    public function showPrivate(
        string $publicId,
        Request $request,
        PrivateAccessTokenService $tokens,
    ): JsonResponse {
        $normalized = strtoupper(trim($publicId));
        if (preg_match('/^[0-9A-HJKMNP-TV-Z]{26}$/', $normalized) !== 1) {
            return ApiResponse::error('WISH_NOT_FOUND', 'Private wish could not be found.', 404);
        }

        $wish = Wish::query()
            ->where('public_id', $normalized)
            ->where('visibility', ContentVisibility::Private->value)
            ->first();

        $providedToken = $request->header('X-Private-Token');

        if ($wish === null || ! $tokens->verify($providedToken, $wish->access_token_hash)) {
            return ApiResponse::error(
                'FORBIDDEN',
                'A valid private access token is required to view this wish.',
                403,
            );
        }

        return ApiResponse::success([
            'public_id' => $wish->public_id,
            'content' => $wish->content,
            'display_alias' => $wish->display_alias,
            'visibility' => $wish->visibility->value,
            'created_at' => $wish->created_at?->toIso8601String() ?? '',
        ]);
    }
}
