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
            'body' => ['required', 'string', 'min:20', 'max:1600'],
            'attribution' => ['nullable', 'string', 'max:60'],
        ]);

        $category = LetterCategory::query()
            ->where('slug', trim((string) $validated['category_slug']))
            ->where('is_active', true)
            ->first();

        if ($category === null) {
            return ApiResponse::error('INVALID_CATEGORY', 'Please choose a valid letter theme.', 422);
        }

        $rawTitle = (string) $validated['title'];
        $rawBody = (string) $validated['body'];
        $rawAttribution = isset($validated['attribution']) && is_string($validated['attribution'])
            ? $validated['attribution']
            : '';

        $cleanTitle = $hasher->sanitizePlainText($rawTitle);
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

        $autoPublish = $safety->isSafeForAutoPublish($rawTitle, $rawBody, $rawAttribution);
        $status = $autoPublish ? LetterStatus::Published : LetterStatus::InReview;

        $letter = Letter::query()->create([
            'category_id' => $category->id,
            'title' => $cleanTitle,
            'body' => $cleanBody,
            'attribution' => $cleanAttribution ?? 'A Fellow Village Traveler',
            'tags' => ['community'],
            'status' => $status->value,
            'published_at' => $autoPublish ? now() : null,
        ]);

        $letter->load('category');

        return ApiResponse::success([
            'public_id' => $letter->public_id,
            'status' => $status->value,
            'letter' => $autoPublish ? (new PublishedLetterResource($letter))->resolve($request) : null,
            'message' => $autoPublish
                ? 'Your letter has been sealed and placed on The Letter House desk!'
                : 'Thank you for writing. Your letter is awaiting quick review before joining the desk.',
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

    public function show(string $publicId, LetterSelectionService $service): JsonResponse
    {
        $letter = $service->findPublishedByPublicId($publicId);

        if ($letter === null) {
            return ApiResponse::error(
                'LETTER_NOT_FOUND',
                'This letter could not be found or is no longer available.',
                404,
            );
        }

        return ApiResponse::success(
            (new PublishedLetterResource($letter))->resolve(request()),
        );
    }
}
