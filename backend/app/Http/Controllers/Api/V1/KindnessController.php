<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\ModerationStatus;
use App\Http\Controllers\Controller;
use App\Models\KindnessMessage;
use App\Services\ContentSafetyService;
use App\Services\SubmitterHashService;
use App\Services\WorldConfigService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class KindnessController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $perPage = min(30, max(5, (int) $request->query('per_page', '12')));

        $paginator = KindnessMessage::query()
            ->approved()
            ->whereNull('parent_id')
            ->with('approvedReplies')
            ->latest('created_at')
            ->paginate($perPage);

        $items = collect($paginator->items())
            ->map(fn (KindnessMessage $msg): array => [
                'public_id' => $msg->public_id,
                'message_type' => $msg->message_type,
                'content' => $msg->content,
                'display_alias' => $msg->display_alias,
                'created_at' => $msg->created_at?->toIso8601String() ?? '',
                'chain_replies' => $msg->approvedReplies->map(fn (KindnessMessage $reply): array => [
                    'public_id' => $reply->public_id,
                    'message_type' => $reply->message_type,
                    'content' => $reply->content,
                    'display_alias' => $reply->display_alias,
                    'created_at' => $reply->created_at?->toIso8601String() ?? '',
                ])->values()->all(),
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
        WorldConfigService $worldConfigService,
    ): JsonResponse {
        $config = $worldConfigService->getPublicConfig();
        if (! (bool) ($config['features']['submissions_enabled'] ?? true)) {
            return ApiResponse::error('SUBMISSIONS_PAUSED', 'Kindness submissions are temporarily paused.', 503);
        }

        $validated = $request->validate([
            'message_type' => ['required', 'in:gratitude,appreciation,chain'],
            'content' => ['required', 'string', 'min:4', 'max:500'],
            'display_alias' => ['nullable', 'string', 'max:40'],
            'parent_public_id' => ['nullable', 'string', 'size:26'],
        ]);

        $rawContent = (string) $validated['content'];
        $rawAlias = isset($validated['display_alias']) && is_string($validated['display_alias'])
            ? $validated['display_alias']
            : '';

        $cleanContent = $hasher->sanitizePlainText($rawContent);
        if (mb_strlen($cleanContent) < 4) {
            return ApiResponse::error('VALIDATION_ERROR', 'Please write a kindness note of at least 4 characters.', 422);
        }

        $alias = $rawAlias !== '' ? $hasher->sanitizePlainText($rawAlias) : null;
        if ($alias === '') {
            $alias = null;
        }

        $parentId = null;
        if (isset($validated['parent_public_id']) && is_string($validated['parent_public_id']) && $validated['parent_public_id'] !== '') {
            $parent = KindnessMessage::query()
                ->approved()
                ->whereNull('parent_id')
                ->where('public_id', strtoupper(trim($validated['parent_public_id'])))
                ->first();

            if ($parent === null) {
                return ApiResponse::error('PARENT_NOT_FOUND', 'The kindness note you are replying to could not be found.', 404);
            }
            $parentId = $parent->id;
        }

        $autoApprove = $safety->isSafeForAutoPublish($rawContent, $rawAlias);
        $status = $autoApprove ? ModerationStatus::Approved : ModerationStatus::Pending;

        $created = KindnessMessage::query()->create([
            'parent_id' => $parentId,
            'message_type' => $parentId !== null ? 'chain' : (string) $validated['message_type'],
            'content' => $cleanContent,
            'display_alias' => $alias,
            'moderation_status' => $status->value,
            'moderated_at' => $autoApprove ? now() : null,
            'submitter_hash' => $hasher->hashForRequest($request),
        ]);

        return ApiResponse::success([
            'public_id' => $created->public_id,
            'moderation_status' => $status->value,
            'message' => $autoApprove
                ? 'Thank you for sharing kindness! Your note is now live in Kindness Square.'
                : 'Thank you for sharing kindness. Your note is awaiting review before joining the square.',
        ], [], 201);
    }
}
