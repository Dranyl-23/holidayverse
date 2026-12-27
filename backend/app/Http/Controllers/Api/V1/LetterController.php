<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\LetterStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\RandomLetterRequest;
use App\Http\Resources\Api\V1\PublishedLetterResource;
use App\Models\Letter;
use App\Models\LetterCategory;
use App\Services\ContentSafetyService;
use App\Services\LetterSelectionService;
use App\Services\SubmitterHashService;
use App\Services\WorldConfigService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class LetterController extends Controller
{
    public function categories(LetterSelectionService $service): JsonResponse
    {
        return ApiResponse::success($service->listActiveCategories());
    }

    public function store(
        Request $request,
        SubmitterHashService $hasher,
        ContentSafetyService $safety,
        WorldConfigService $worldConfigService,
    ): JsonResponse {
        $config = $worldConfigService->getPublicConfig();
        if (! (bool) ($config['features']['submissions_enabled'] ?? true)) {
            return ApiResponse::error('SUBMISSIONS_PAUSED', 'Letter submissions are temporarily paused.', 503);
        }

        $validated = $request->validate([
            'category_slug' => ['required', 'string', 'max:64'],
            'title' => ['required', 'string', 'min:4', 'max:120'],
            'recipient_name' => ['nullable', 'string', 'max:60'],
            'body' => ['required', 'string', 'min:20', 'max:1600'],
            'attribution' => ['nullable', 'string', 'max:60'],
            'is_private' => ['nullable', 'boolean'],
        ]);

        $category = LetterCategory::query()
            ->where('slug', trim((string) $validated['category_slug']))
            ->where('is_active', true)
            ->first();

        if ($category === null) {
            return ApiResponse::error('INVALID_CATEGORY', 'Please choose a valid letter theme.', 422);
        }

        $rawTitle = (string) $validated['title'];
        $rawRecipient = isset($validated['recipient_name']) && is_string($validated['recipient_name'])
            ? $validated['recipient_name']
            : '';
        $rawBody = (string) $validated['body'];
        $rawAttribution = isset($validated['attribution']) && is_string($validated['attribution'])
            ? $validated['attribution']
            : '';
        $isPrivate = (bool) ($validated['is_private'] ?? false);

        $cleanTitle = $hasher->sanitizePlainText($rawTitle);
        $cleanRecipient = $rawRecipient !== '' ? $hasher->sanitizePlainText($rawRecipient) : null;
        if ($cleanRecipient === '') {
            $cleanRecipient = null;
        }
        $cleanBody = $hasher->sanitizePlainText($rawBody);
        $cleanAttribution = $rawAttribution !== '' ? $hasher->sanitizePlainText($rawAttribution) : null;
        if ($cleanAttribution === '') {
            $cleanAttribution = null;
        }

        if (mb_strlen($cleanTitle) < 4 || mb_strlen($cleanBody) < 20) {
            return ApiResponse::error(
                'VALIDATION_ERROR',
                'Please write a title (at least 4 characters) and message (at least 20 characters).',
                422,
            );
        }

        $autoPublish = $safety->isSafeForAutoPublish($rawTitle, $rawRecipient, $rawBody, $rawAttribution);
        $status = $autoPublish ? LetterStatus::Published : LetterStatus::InReview;

        $shareToken = null;
        $privateTokenHash = null;
        if ($isPrivate) {
            $shareToken = bin2hex(random_bytes(16));
            $privateTokenHash = hash('sha256', $shareToken);
        }

        $letter = Letter::query()->create([
            'category_id' => $category->id,
            'title' => $cleanTitle,
            'recipient_name' => $cleanRecipient,
            'body' => $cleanBody,
            'attribution' => $cleanAttribution ?? 'A Fellow Village Traveler',
            'tags' => $isPrivate ? ['community', 'personal-link'] : ['community'],
            'status' => $status->value,
            'is_private' => $isPrivate,
            'private_token_hash' => $privateTokenHash,
            'published_at' => $autoPublish ? now() : null,
        ]);

        $letter->load('category');

        $message = match (true) {
            $isPrivate && $autoPublish => 'Your personal letter is sealed! Share the private link with someone special.',
            $autoPublish => 'Your letter has been sealed and placed on The Letter House desk!',
            default => 'Thank you for writing. Your letter is awaiting quick review before becoming available.',
        };

        return ApiResponse::success([
            'public_id' => $letter->public_id,
            'status' => $status->value,
            'is_private' => $isPrivate,
            'share_token' => ($isPrivate && $autoPublish) ? $shareToken : null,
            'letter' => $autoPublish ? (new PublishedLetterResource($letter))->resolve($request) : null,
            'message' => $message,
        ], [], 201);
    }

    public function random(RandomLetterRequest $request, LetterSelectionService $service): JsonResponse
    {
        $result = $service->selectRandom(
            $request->categorySlug(),
            $request->excludePublicIds(),
        );

        if ($result['letter'] === null) {
            return ApiResponse::success(null, $result['meta']);
        }

        return ApiResponse::success(
            (new PublishedLetterResource($result['letter']))->resolve($request),
            $result['meta'],
        );
    }

    public function show(string $publicId, Request $request, LetterSelectionService $service): JsonResponse
    {
        $headerToken = $request->header('X-Letter-Token');
        $queryToken = $request->query('token') ?? $request->query('t');
        $shareToken = is_string($headerToken) && trim($headerToken) !== ''
            ? $headerToken
            : (is_string($queryToken) ? $queryToken : null);

        $letter = $service->findPublishedByPublicId($publicId, $shareToken);

        if ($letter === null) {
            return ApiResponse::error(
                'LETTER_NOT_FOUND',
                'This letter could not be found or is no longer available.',
                404,
            );
        }

        $response = ApiResponse::success(
            (new PublishedLetterResource($letter))->resolve($request),
        );

        if ($letter->is_private) {
            $response->header('Cache-Control', 'no-store, private');
        }

        return $response;
    }
}
