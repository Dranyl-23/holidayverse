<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\ContentVisibility;
use App\Enums\ModerationStatus;
use App\Http\Controllers\Controller;
use App\Models\Wish;
use App\Services\ContentSafetyService;
use App\Services\PrivateAccessTokenService;
use App\Services\SubmitterHashService;
use App\Services\WorldConfigService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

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
                'warmth_count' => (int) ($w->warmth_count ?? 0),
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
        ContentSafetyService $safety,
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

        $rawContent = (string) $validated['content'];
        $rawAlias = isset($validated['display_alias']) && is_string($validated['display_alias'])
            ? $validated['display_alias']
            : '';

        $cleanContent = $hasher->sanitizePlainText($rawContent);
        if (mb_strlen($cleanContent) < 4) {
            return ApiResponse::error('VALIDATION_ERROR', 'Please write a wish of at least 4 characters.', 422);
        }

        $alias = $rawAlias !== '' ? $hasher->sanitizePlainText($rawAlias) : null;
        if ($alias === '') {
            $alias = null;
        }

        $visibility = ContentVisibility::from((string) $validated['visibility']);
        $issued = $visibility === ContentVisibility::Private ? $tokens->issue() : null;

        // Server unconditionally ignores client moderation flags.
        // Clean public wishes publish immediately; suspicious/HTML/spam payloads stay pending for admin review.
        $autoApprove = $visibility === ContentVisibility::Public
            && $safety->isSafeForAutoPublish($rawContent, $rawAlias);
        $status = $autoApprove ? ModerationStatus::Approved : ModerationStatus::Pending;

        $wish = Wish::query()->create([
            'content' => $cleanContent,
            'display_alias' => $alias,
            'visibility' => $visibility->value,
            'moderation_status' => $status->value,
            'moderated_at' => $autoApprove ? now() : null,
            'access_token_hash' => $issued['hash'] ?? null,
            'submitter_hash' => $hasher->hashForRequest($request),
        ]);

        $message = match (true) {
            $visibility === ContentVisibility::Private => 'Your private wish has been sealed safely. Save your one-time private token to revisit it.',
            $autoApprove => 'Your wish is now glowing publicly in the Wishing Garden!',
            default => 'Your wish has been placed in the garden queue and will glow publicly once approved.',
        };

        return ApiResponse::success([
            'public_id' => $wish->public_id,
            'visibility' => $visibility->value,
            'moderation_status' => $status->value,
            'private_token' => $issued['plain'] ?? null,
            'message' => $message,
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

    public function warmth(
        string $publicId,
        Request $request,
        SubmitterHashService $hasher,
    ): JsonResponse {
        $normalized = strtoupper(trim($publicId));
        if (preg_match('/^[0-9A-HJKMNP-TV-Z]{26}$/', $normalized) !== 1) {
            return ApiResponse::error('WISH_NOT_FOUND', 'Wish could not be found.', 404);
        }

        $wish = Wish::query()
            ->publicApproved()
            ->where('public_id', $normalized)
            ->first();

        if ($wish === null) {
            return ApiResponse::error('WISH_NOT_FOUND', 'Wish could not be found.', 404);
        }

        $reactorHash = $hasher->hashForRequest($request);

        /** @var array{count: int, added: bool} $outcome */
        $outcome = DB::transaction(function () use ($wish, $reactorHash): array {
            $inserted = DB::table('warmth_reactions')->insertOrIgnore([
                'target_type' => 'wish',
                'target_id' => $wish->id,
                'reactor_hash' => $reactorHash,
                'created_at' => now(),
            ]);

            if ($inserted > 0) {
                Wish::query()->whereKey($wish->id)->increment('warmth_count');
            }

            $freshCount = (int) Wish::query()->whereKey($wish->id)->value('warmth_count');

            return [
                'count' => $freshCount,
                'added' => $inserted > 0,
            ];
        });

        return ApiResponse::success([
            'public_id' => $wish->public_id,
            'warmth_count' => $outcome['count'],
            'already_warmed' => ! $outcome['added'],
        ], [], $outcome['added'] ? 201 : 200);
    }
}
