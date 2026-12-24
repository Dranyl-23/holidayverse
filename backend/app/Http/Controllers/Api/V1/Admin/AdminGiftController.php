<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Gift;
use App\Models\User;
use App\Services\AuditLogService;
use App\Services\SubmitterHashService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class AdminGiftController extends Controller
{
    private const ULID_REGEX = '/^[0-9A-HJKMNP-TV-Z]{26}$/';

    public function __construct(
        private readonly AuditLogService $auditLogService,
        private readonly SubmitterHashService $sanitizer,
    ) {}

    public function index(): JsonResponse
    {
        Gate::authorize('viewAny', Gift::class);

        $gifts = Gift::query()
            ->orderByDesc('is_active')
            ->orderBy('category')
            ->orderBy('title')
            ->get()
            ->map(fn (Gift $g): array => $this->formatGift($g))
            ->all();

        return ApiResponse::success($gifts);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('create', Gift::class);

        $validated = $request->validate([
            'category' => ['required', 'string', 'min:2', 'max:60', 'regex:/^[a-z0-9-]+$/'],
            'title' => ['required', 'string', 'min:3', 'max:140'],
            'description' => ['required', 'string', 'min:8', 'max:600'],
            'payload_type' => ['required', Rule::in(['keepsake_note', 'holiday_quote', 'gentle_prompt'])],
            'message' => ['required', 'string', 'min:4', 'max:600'],
            'is_active' => ['sometimes', 'boolean'],
            'weight' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        /** @var User $actor */
        $actor = $request->user();

        $gift = Gift::query()->create([
            'category' => (string) $validated['category'],
            'title' => $this->sanitizer->sanitizePlainText((string) $validated['title']),
            'description' => $this->sanitizer->sanitizePlainText((string) $validated['description']),
            'payload_type' => (string) $validated['payload_type'],
            'payload' => [
                'message' => $this->sanitizer->sanitizePlainText((string) $validated['message']),
            ],
            'is_active' => (bool) ($validated['is_active'] ?? true),
            'weight' => (int) ($validated['weight'] ?? 10),
        ]);

        $this->auditLogService->record(
            actor: $actor,
            action: 'gift.create',
            targetType: 'gift',
            targetPublicId: $gift->public_id,
            afterState: $this->formatGift($gift),
            request: $request,
        );

        return ApiResponse::success($this->formatGift($gift), [], 201);
    }

    public function update(Request $request, string $publicId): JsonResponse
    {
        $gift = $this->findByPublicId($publicId);
        if (! $gift) {
            return ApiResponse::error('GIFT_NOT_FOUND', 'Gift not found.', 404);
        }

        Gate::authorize('update', $gift);

        $validated = $request->validate([
            'category' => ['sometimes', 'string', 'min:2', 'max:60', 'regex:/^[a-z0-9-]+$/'],
            'title' => ['sometimes', 'string', 'min:3', 'max:140'],
            'description' => ['sometimes', 'string', 'min:8', 'max:600'],
            'payload_type' => ['sometimes', Rule::in(['keepsake_note', 'holiday_quote', 'gentle_prompt'])],
            'message' => ['sometimes', 'string', 'min:4', 'max:600'],
            'is_active' => ['sometimes', 'boolean'],
            'weight' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $before = $this->formatGift($gift);

        if (isset($validated['category'])) {
            $gift->category = (string) $validated['category'];
        }
        if (isset($validated['title'])) {
            $gift->title = $this->sanitizer->sanitizePlainText((string) $validated['title']);
        }
        if (isset($validated['description'])) {
            $gift->description = $this->sanitizer->sanitizePlainText((string) $validated['description']);
        }
        if (isset($validated['payload_type'])) {
            $gift->payload_type = (string) $validated['payload_type'];
        }
        if (isset($validated['message'])) {
            $payload = is_array($gift->payload) ? $gift->payload : [];
            $payload['message'] = $this->sanitizer->sanitizePlainText((string) $validated['message']);
            $gift->payload = $payload;
        }
        if (array_key_exists('is_active', $validated)) {
            $gift->is_active = (bool) $validated['is_active'];
        }
        if (array_key_exists('weight', $validated)) {
            $gift->weight = (int) $validated['weight'];
        }

        $gift->save();

        /** @var User $actor */
        $actor = $request->user();
        $this->auditLogService->record(
            actor: $actor,
            action: 'gift.update',
            targetType: 'gift',
            targetPublicId: $gift->public_id,
            beforeState: $before,
            afterState: $this->formatGift($gift),
            request: $request,
        );

        return ApiResponse::success($this->formatGift($gift));
    }

    public function destroy(Request $request, string $publicId): JsonResponse
    {
        $gift = $this->findByPublicId($publicId);
        if (! $gift) {
            return ApiResponse::error('GIFT_NOT_FOUND', 'Gift not found.', 404);
        }

        Gate::authorize('delete', $gift);

        $before = $this->formatGift($gift);
        $gift->delete();

        /** @var User $actor */
        $actor = $request->user();
        $this->auditLogService->record(
            actor: $actor,
            action: 'gift.delete',
            targetType: 'gift',
            targetPublicId: $publicId,
            beforeState: $before,
            request: $request,
        );

        return ApiResponse::success(['deleted' => true]);
    }

    private function findByPublicId(string $publicId): ?Gift
    {
        if (preg_match(self::ULID_REGEX, $publicId) !== 1) {
            return null;
        }

        return Gift::query()->where('public_id', $publicId)->first();
    }

    /**
     * @return array<string, mixed>
     */
    private function formatGift(Gift $gift): array
    {
        $payload = is_array($gift->payload) ? $gift->payload : [];
        $message = '';
        foreach (['message', 'action', 'quote'] as $k) {
            if (isset($payload[$k]) && is_string($payload[$k])) {
                $message = $payload[$k];
                break;
            }
        }

        return [
            'public_id' => $gift->public_id,
            'category' => $gift->category,
            'title' => $gift->title,
            'description' => $gift->description,
            'payload_type' => $gift->payload_type,
            'message' => $message,
            'is_active' => (bool) $gift->is_active,
            'weight' => (int) $gift->weight,
            'updated_at' => $gift->updated_at?->toIso8601String(),
        ];
    }
}
