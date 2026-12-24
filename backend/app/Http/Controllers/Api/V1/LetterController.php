<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\RandomLetterRequest;
use App\Http\Resources\Api\V1\PublishedLetterResource;
use App\Services\LetterSelectionService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

final class LetterController extends Controller
{
    public function categories(LetterSelectionService $service): JsonResponse
    {
        return ApiResponse::success($service->listActiveCategories());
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
