<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\GiftSelectionService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class GiftController extends Controller
{
    public function categories(GiftSelectionService $service): JsonResponse
    {
        return ApiResponse::success($service->listCategories());
    }

    public function draw(Request $request, GiftSelectionService $service): JsonResponse
    {
        $validated = $request->validate([
            'category' => ['nullable', 'string', 'max:64', 'regex:/^[a-z0-9-]+$/'],
            'exclude' => ['nullable', 'array', 'max:50'],
            'exclude.*' => ['string', 'max:26'],
        ]);

        $category = isset($validated['category']) && is_string($validated['category'])
            ? $validated['category']
            : null;

        $exclude = [];
        if (isset($validated['exclude']) && is_array($validated['exclude'])) {
            foreach ($validated['exclude'] as $id) {
                if (is_string($id)) {
                    $clean = strtoupper(trim($id));
                    if (preg_match('/^[0-9A-HJKMNP-TV-Z]{26}$/', $clean) === 1) {
                        $exclude[] = $clean;
                    }
                }
            }
        }

        $result = $service->draw($category, array_values(array_unique($exclude)));

        if ($result['gift'] === null) {
            return ApiResponse::success(null, $result['meta']);
        }

        $gift = $result['gift'];

        return ApiResponse::success([
            'public_id' => $gift->public_id,
            'category' => $gift->category,
            'title' => $gift->title,
            'description' => $gift->description,
            'payload_type' => $gift->payload_type,
            'payload' => (object) (is_array($gift->payload) ? $gift->payload : []),
        ], $result['meta']);
    }
}
