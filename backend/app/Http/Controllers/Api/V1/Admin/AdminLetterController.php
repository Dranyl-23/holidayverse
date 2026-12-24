<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\LetterStatus;
use App\Http\Controllers\Controller;
use App\Models\Letter;
use App\Models\LetterCategory;
use App\Models\User;
use App\Services\AuditLogService;
use App\Services\SubmitterHashService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class AdminLetterController extends Controller
{
    private const ULID_REGEX = '/^[0-9A-HJKMNP-TV-Z]{26}$/';

    public function __construct(
        private readonly AuditLogService $auditLogService,
        private readonly SubmitterHashService $sanitizer,
    ) {}

    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Letter::class);

        $perPage = min(40, max(5, (int) $request->query('per_page', '20')));
        $status = $request->query('status');
        $categorySlug = $request->query('category');
        $search = is_string($request->query('search')) ? trim($request->query('search')) : '';

        $query = Letter::query()
            ->with('category')
            ->orderByDesc('updated_at');

        if (is_string($status) && in_array($status, array_column(LetterStatus::cases(), 'value'), true)) {
            $query->where('status', $status);
        }

        if (is_string($categorySlug) && $categorySlug !== '') {
            $query->whereHas('category', fn ($q) => $q->where('slug', $categorySlug));
        }

        if ($search !== '') {
            $like = '%'.str_replace(['%', '_'], ['\\%', '\\_'], $search).'%';
            $query->where(function ($q) use ($like): void {
                $q->where('title', 'like', $like)
                    ->orWhere('body', 'like', $like);
            });
        }

        $paginator = $query->paginate($perPage);

        $items = collect($paginator->items())->map(fn (Letter $l): array => $this->formatLetter($l))->all();

        return ApiResponse::success($items, [
            'pagination' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('create', Letter::class);

        $validated = $request->validate([
            'category_slug' => ['required', 'string', 'exists:letter_categories,slug'],
            'title' => ['required', 'string', 'min:3', 'max:160'],
            'body' => ['required', 'string', 'min:20', 'max:5000'],
            'attribution' => ['nullable', 'string', 'max:120'],
            'tags' => ['nullable', 'array', 'max:8'],
            'tags.*' => ['string', 'max:32'],
            'status' => ['sometimes', Rule::in([LetterStatus::Draft->value, LetterStatus::InReview->value])],
        ]);

        /** @var User $actor */
        $actor = $request->user();
        $category = LetterCategory::query()->where('slug', $validated['category_slug'])->firstOrFail();

        $letter = Letter::query()->create([
            'category_id' => $category->id,
            'title' => $this->sanitizer->sanitizePlainText((string) $validated['title']),
            'body' => $this->sanitizer->sanitizePlainText((string) $validated['body']),
            'attribution' => isset($validated['attribution'])
                ? $this->sanitizer->sanitizePlainText((string) $validated['attribution'])
                : null,
            'tags' => $validated['tags'] ?? [],
            'status' => $validated['status'] ?? LetterStatus::Draft->value,
            'author_id' => $actor->id,
        ]);

        $letter->load('category');

        $this->auditLogService->record(
            actor: $actor,
            action: 'letter.create',
            targetType: 'letter',
            targetPublicId: $letter->public_id,
            afterState: $this->snapshot($letter),
            request: $request,
        );

        return ApiResponse::success($this->formatLetter($letter), [], 201);
    }

    public function update(Request $request, string $publicId): JsonResponse
    {
        $letter = $this->findByPublicId($publicId);
        if (! $letter) {
            return ApiResponse::error('LETTER_NOT_FOUND', 'Letter not found.', 404);
        }

        Gate::authorize('update', $letter);

        $validated = $request->validate([
            'category_slug' => ['sometimes', 'string', 'exists:letter_categories,slug'],
            'title' => ['sometimes', 'string', 'min:3', 'max:160'],
            'body' => ['sometimes', 'string', 'min:20', 'max:5000'],
            'attribution' => ['nullable', 'string', 'max:120'],
            'tags' => ['nullable', 'array', 'max:8'],
            'tags.*' => ['string', 'max:32'],
        ]);

        $before = $this->snapshot($letter);

        if (isset($validated['category_slug'])) {
            $category = LetterCategory::query()->where('slug', $validated['category_slug'])->firstOrFail();
            $letter->category_id = $category->id;
        }
        if (isset($validated['title'])) {
            $letter->title = $this->sanitizer->sanitizePlainText((string) $validated['title']);
        }
        if (isset($validated['body'])) {
            $letter->body = $this->sanitizer->sanitizePlainText((string) $validated['body']);
        }
        if (array_key_exists('attribution', $validated)) {
            $letter->attribution = $validated['attribution'] !== null
                ? $this->sanitizer->sanitizePlainText((string) $validated['attribution'])
                : null;
        }
        if (array_key_exists('tags', $validated)) {
            $letter->tags = $validated['tags'] ?? [];
        }

        $letter->save();
        $letter->load('category');

        /** @var User $actor */
        $actor = $request->user();
        $this->auditLogService->record(
            actor: $actor,
            action: 'letter.update',
            targetType: 'letter',
            targetPublicId: $letter->public_id,
            beforeState: $before,
            afterState: $this->snapshot($letter),
            request: $request,
        );

        return ApiResponse::success($this->formatLetter($letter));
    }

    public function transition(Request $request, string $publicId): JsonResponse
    {
        $letter = $this->findByPublicId($publicId);
        if (! $letter) {
            return ApiResponse::error('LETTER_NOT_FOUND', 'Letter not found.', 404);
        }

        Gate::authorize('transition', $letter);

        $validated = $request->validate([
            'target_status' => ['required', Rule::in(array_column(LetterStatus::cases(), 'value'))],
            'reason' => ['nullable', 'string', 'max:300'],
            'checklist' => ['nullable', 'array'],
            'checklist.tone_checked' => ['nullable', 'boolean'],
            'checklist.inclusivity_checked' => ['nullable', 'boolean'],
            'checklist.grammar_checked' => ['nullable', 'boolean'],
            'checklist.duplication_checked' => ['nullable', 'boolean'],
        ]);

        $targetStatus = LetterStatus::from((string) $validated['target_status']);

        // Enforce mandatory 4-point editorial checklist before publishing any letter
        if ($targetStatus === LetterStatus::Published) {
            $checklist = is_array($validated['checklist'] ?? null) ? $validated['checklist'] : [];
            $requiredKeys = ['tone_checked', 'inclusivity_checked', 'grammar_checked', 'duplication_checked'];
            $missing = [];
            foreach ($requiredKeys as $key) {
                if (($checklist[$key] ?? false) !== true) {
                    $missing["checklist.{$key}"] = ['Editorial checklist confirmation is required before publishing.'];
                }
            }

            if ($missing !== []) {
                return ApiResponse::error(
                    'EDITORIAL_CHECKLIST_INCOMPLETE',
                    'Please confirm all four editorial review checks before publishing this letter.',
                    422,
                    $missing,
                );
            }
        }

        /** @var User $actor */
        $actor = $request->user();
        $before = $this->snapshot($letter);

        $letter->status = $targetStatus;
        if ($targetStatus === LetterStatus::Published) {
            $letter->reviewed_by = $actor->id;
            $letter->reviewed_at = now();
            $letter->published_at = $letter->published_at ?? now();
        }
        $letter->save();
        $letter->load('category');

        $this->auditLogService->record(
            actor: $actor,
            action: 'letter.transition',
            targetType: 'letter',
            targetPublicId: $letter->public_id,
            beforeState: $before,
            afterState: $this->snapshot($letter),
            reason: isset($validated['reason']) ? (string) $validated['reason'] : null,
            request: $request,
        );

        return ApiResponse::success($this->formatLetter($letter));
    }

    private function findByPublicId(string $publicId): ?Letter
    {
        if (preg_match(self::ULID_REGEX, $publicId) !== 1) {
            return null;
        }

        return Letter::query()->with('category')->where('public_id', $publicId)->first();
    }

    /**
     * @return array<string, mixed>
     */
    private function formatLetter(Letter $letter): array
    {
        return [
            'public_id' => $letter->public_id,
            'category' => [
                'slug' => $letter->category?->slug ?? '',
                'name' => $letter->category?->name ?? '',
            ],
            'title' => $letter->title,
            'body' => $letter->body,
            'attribution' => $letter->attribution,
            'tags' => $letter->tags ?? [],
            'status' => $letter->status instanceof LetterStatus ? $letter->status->value : (string) $letter->status,
            'reviewed_at' => $letter->reviewed_at?->toIso8601String(),
            'published_at' => $letter->published_at?->toIso8601String(),
            'updated_at' => $letter->updated_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function snapshot(Letter $letter): array
    {
        return [
            'title' => $letter->title,
            'status' => $letter->status instanceof LetterStatus ? $letter->status->value : (string) $letter->status,
            'category_id' => $letter->category_id,
            'published_at' => $letter->published_at?->toIso8601String(),
        ];
    }
}
