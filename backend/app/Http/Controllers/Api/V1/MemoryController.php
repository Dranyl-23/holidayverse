<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\ContentVisibility;
use App\Enums\ModerationStatus;
use App\Http\Controllers\Controller;
use App\Models\MediaAsset;
use App\Models\Memory;
use App\Services\MediaSanitizerService;
use App\Services\PrivateAccessTokenService;
use App\Services\SubmitterHashService;
use App\Services\WorldConfigService;
use App\Support\ApiResponse;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Symfony\Component\HttpFoundation\Response;

final class MemoryController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $perPage = min(24, max(6, (int) $request->query('per_page', '12')));
        $paginator = Memory::query()
            ->publicApproved()
            ->with('mediaAsset')
            ->latest('created_at')
            ->paginate($perPage);

        $items = collect($paginator->items())
            ->map(fn (Memory $m): array => [
                'public_id' => $m->public_id,
                'entry_type' => $m->entry_type,
                'title' => $m->title,
                'body' => $m->body,
                'media_url' => $m->mediaAsset ? '/api/v1/media/'.$m->mediaAsset->public_id : null,
                'created_at' => $m->created_at?->toIso8601String() ?? '',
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
        MediaSanitizerService $sanitizer,
        WorldConfigService $worldConfigService,
    ): JsonResponse {
        $config = $worldConfigService->getPublicConfig();
        if (! (bool) ($config['features']['submissions_enabled'] ?? true)) {
            return ApiResponse::error('SUBMISSIONS_PAUSED', 'Memory submissions are temporarily paused.', 503);
        }

        $validated = $request->validate([
            'entry_type' => ['required', 'in:recap,scrapbook,time_capsule'],
            'title' => ['required', 'string', 'min:3', 'max:140'],
            'body' => ['required', 'string', 'min:8', 'max:2000'],
            'visibility' => ['required', 'in:private,public'],
            'unlock_at' => ['nullable', 'date'],
            'photo' => ['nullable', 'file', 'max:5120'],
        ]);

        $entryType = (string) $validated['entry_type'];
        // Time capsules are always private to protect personal future messages
        $visibility = $entryType === 'time_capsule'
            ? ContentVisibility::Private
            : ContentVisibility::from((string) $validated['visibility']);

        $cleanTitle = $hasher->sanitizePlainText((string) $validated['title']);
        $cleanBody = $hasher->sanitizePlainText((string) $validated['body']);
        if (mb_strlen($cleanTitle) < 3 || mb_strlen($cleanBody) < 8) {
            return ApiResponse::error('VALIDATION_ERROR', 'Please provide a valid title and memory message.', 422);
        }

        $unlockAt = null;
        if (isset($validated['unlock_at']) && is_string($validated['unlock_at']) && $validated['unlock_at'] !== '') {
            $unlockAt = CarbonImmutable::parse($validated['unlock_at'])->setTimezone('UTC');
        }

        $uploadedFile = $request->file('photo');
        $mediaAsset = null;

        if ($uploadedFile instanceof UploadedFile) {
            try {
                $mediaAsset = $sanitizer->sanitizeAndStore($uploadedFile);
            } catch (RuntimeException $e) {
                $code = $e->getMessage();
                if ($code === 'UPLOAD_SANITIZER_UNAVAILABLE') {
                    return ApiResponse::error(
                        'UPLOAD_SANITIZER_UNAVAILABLE',
                        'Photo uploads are currently disabled on this server until the GD image sanitizer extension is enabled.',
                        503,
                    );
                }

                return ApiResponse::error(
                    $code,
                    'Only clean JPEG, PNG, or WebP images under 5 MB are accepted.',
                    422,
                );
            }
        }

        $issued = $visibility === ContentVisibility::Private ? $tokens->issue() : null;

        $memory = DB::transaction(fn (): Memory => Memory::query()->create([
            'entry_type' => $entryType,
            'title' => $cleanTitle,
            'body' => $cleanBody,
            'media_asset_id' => $mediaAsset?->id,
            'visibility' => $visibility->value,
            'moderation_status' => ModerationStatus::Pending->value,
            'access_token_hash' => $issued['hash'] ?? null,
            'unlock_at' => $unlockAt,
            'submitter_hash' => $hasher->hashForRequest($request),
        ]));

        return ApiResponse::success([
            'public_id' => $memory->public_id,
            'entry_type' => $memory->entry_type,
            'visibility' => $visibility->value,
            'moderation_status' => ModerationStatus::Pending->value,
            'unlock_at' => $memory->unlock_at?->toIso8601String(),
            'private_token' => $issued['plain'] ?? null,
            'message' => $visibility === ContentVisibility::Private
                ? 'Your private memory has been sealed safely. Save your one-time private token and ID.'
                : 'Your 2026 memory has been received and will appear in Memory Lane once approved.',
        ], [], 201);
    }

    public function showPrivate(
        string $publicId,
        Request $request,
        PrivateAccessTokenService $tokens,
    ): JsonResponse {
        $normalized = strtoupper(trim($publicId));
        if (preg_match('/^[0-9A-HJKMNP-TV-Z]{26}$/', $normalized) !== 1) {
            return ApiResponse::error('MEMORY_NOT_FOUND', 'Private memory could not be found.', 404);
        }

        $memory = Memory::query()
            ->with('mediaAsset')
            ->where('public_id', $normalized)
            ->where('visibility', ContentVisibility::Private->value)
            ->first();

        $providedToken = $request->header('X-Private-Token');

        if ($memory === null || ! $tokens->verify($providedToken, $memory->access_token_hash)) {
            return ApiResponse::error(
                'FORBIDDEN',
                'A valid private access token is required to open this memory.',
                403,
            );
        }

        // Enforce time-capsule lock strictly on the server (never expose body early)
        if ($memory->isTimeLocked()) {
            return ApiResponse::success([
                'public_id' => $memory->public_id,
                'entry_type' => $memory->entry_type,
                'title' => $memory->title,
                'locked' => true,
                'unlock_at' => $memory->unlock_at?->toIso8601String(),
                'body' => null,
                'media_url' => null,
                'created_at' => $memory->created_at?->toIso8601String() ?? '',
            ]);
        }

        return ApiResponse::success([
            'public_id' => $memory->public_id,
            'entry_type' => $memory->entry_type,
            'title' => $memory->title,
            'locked' => false,
            'unlock_at' => $memory->unlock_at?->toIso8601String(),
            'body' => $memory->body,
            'media_url' => $memory->mediaAsset ? '/api/v1/media/'.$memory->mediaAsset->public_id : null,
            'created_at' => $memory->created_at?->toIso8601String() ?? '',
        ]);
    }

    public function media(
        string $publicId,
        Request $request,
        PrivateAccessTokenService $tokens,
    ): Response {
        $normalized = strtoupper(trim($publicId));
        if (preg_match('/^[0-9A-HJKMNP-TV-Z]{26}$/', $normalized) !== 1) {
            return ApiResponse::error('MEDIA_NOT_FOUND', 'Media asset not found.', 404);
        }

        $asset = MediaAsset::query()->where('public_id', $normalized)->first();
        if ($asset === null) {
            return ApiResponse::error('MEDIA_NOT_FOUND', 'Media asset not found.', 404);
        }

        $memory = Memory::query()->where('media_asset_id', $asset->id)->first();
        if ($memory === null) {
            return ApiResponse::error('MEDIA_NOT_FOUND', 'Media asset not found.', 404);
        }

        $authorized = false;
        if (
            $memory->visibility === ContentVisibility::Public
            && $memory->moderation_status === ModerationStatus::Approved
            && ! $memory->isTimeLocked()
        ) {
            $authorized = true;
        } elseif (
            $memory->visibility === ContentVisibility::Private
            && ! $memory->isTimeLocked()
            && $tokens->verify($request->header('X-Private-Token'), $memory->access_token_hash)
        ) {
            $authorized = true;
        }

        if (! $authorized) {
            return ApiResponse::error('FORBIDDEN', 'You are not authorized to access this image.', 403);
        }

        if (! Storage::disk($asset->storage_disk)->exists($asset->storage_path)) {
            return ApiResponse::error('MEDIA_NOT_FOUND', 'Media file missing from storage.', 404);
        }

        $bytes = Storage::disk($asset->storage_disk)->get($asset->storage_path);

        return response($bytes, 200, [
            'Content-Type' => $asset->mime_type,
            'X-Content-Type-Options' => 'nosniff',
            'Content-Disposition' => 'inline',
            'Cache-Control' => $memory->visibility === ContentVisibility::Private
                ? 'private, no-store'
                : 'public, max-age=3600',
        ]);
    }
}
