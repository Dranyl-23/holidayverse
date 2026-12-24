<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use App\Models\WorldSetting;
use App\Services\AuditLogService;
use App\Services\WorldConfigService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class AdminSystemController extends Controller
{
    public function __construct(
        private readonly WorldConfigService $worldConfigService,
        private readonly AuditLogService $auditLogService,
    ) {}

    public function getSettings(): JsonResponse
    {
        Gate::authorize('manage-world-settings');

        return ApiResponse::success($this->worldConfigService->getPublicConfig());
    }

    public function updateSettings(Request $request): JsonResponse
    {
        Gate::authorize('manage-world-settings');

        $validDestIds = array_column(WorldConfigService::defaultDestinations(), 'id');

        $validated = $request->validate([
            'new_year_target_iso' => ['sometimes', 'date'],
            'submissions_enabled' => ['sometimes', 'boolean'],
            'destinations' => ['sometimes', 'array', 'min:1'],
            'destinations.*.id' => ['required', Rule::in($validDestIds)],
            'destinations.*.status' => ['required', Rule::in(['available', 'preview', 'coming_soon'])],
            'destinations.*.enabled' => ['required', 'boolean'],
        ]);

        $before = $this->worldConfigService->getPublicConfig();

        if (isset($validated['new_year_target_iso'])) {
            WorldSetting::query()->updateOrCreate(
                ['key' => 'new_year_target_iso'],
                ['value' => (string) $validated['new_year_target_iso']],
            );
        }

        if (array_key_exists('submissions_enabled', $validated)) {
            $currentFeatures = is_array($before['features'] ?? null) ? $before['features'] : [];
            $currentFeatures['submissions_enabled'] = (bool) $validated['submissions_enabled'];
            WorldSetting::query()->updateOrCreate(
                ['key' => 'features'],
                ['value' => $currentFeatures],
            );
        }

        if (isset($validated['destinations']) && is_array($validated['destinations'])) {
            $updatesById = [];
            foreach ($validated['destinations'] as $row) {
                $updatesById[(string) $row['id']] = $row;
            }

            $merged = [];
            foreach (WorldConfigService::defaultDestinations() as $default) {
                $id = $default['id'];
                $existing = collect($before['destinations'] ?? [])->firstWhere('id', $id) ?? $default;
                $override = $updatesById[$id] ?? null;

                $merged[] = [
                    'id' => $id,
                    'name' => $existing['name'] ?? $default['name'],
                    'tagline' => $existing['tagline'] ?? $default['tagline'],
                    'status' => is_array($override) ? (string) $override['status'] : (string) ($existing['status'] ?? $default['status']),
                    'enabled' => is_array($override) ? (bool) $override['enabled'] : (bool) ($existing['enabled'] ?? $default['enabled']),
                ];
            }

            WorldSetting::query()->updateOrCreate(
                ['key' => 'destinations'],
                ['value' => $merged],
            );
        }

        $after = $this->worldConfigService->getPublicConfig();

        /** @var User $actor */
        $actor = $request->user();
        $this->auditLogService->record(
            actor: $actor,
            action: 'world_settings.update',
            targetType: 'world_settings',
            targetPublicId: 'global',
            beforeState: [
                'submissions_enabled' => $before['features']['submissions_enabled'] ?? true,
                'new_year_target_iso' => $before['new_year_target_iso'] ?? null,
            ],
            afterState: [
                'submissions_enabled' => $after['features']['submissions_enabled'] ?? true,
                'new_year_target_iso' => $after['new_year_target_iso'] ?? null,
            ],
            request: $request,
        );

        return ApiResponse::success($after);
    }

    public function auditLogs(Request $request): JsonResponse
    {
        Gate::authorize('view-audit-logs');

        $perPage = min(50, max(10, (int) $request->query('per_page', '25')));
        $action = $request->query('action');
        $targetType = $request->query('target_type');

        $query = AuditLog::query()->orderByDesc('created_at')->orderByDesc('id');

        if (is_string($action) && $action !== '') {
            $query->where('action', $action);
        }
        if (is_string($targetType) && $targetType !== '') {
            $query->where('target_type', $targetType);
        }

        $paginator = $query->paginate($perPage);

        $items = collect($paginator->items())->map(fn (AuditLog $log): array => [
            'public_id' => $log->public_id,
            'actor_email' => $log->actor_email,
            'actor_role' => $log->actor_role,
            'action' => $log->action,
            'target_type' => $log->target_type,
            'target_public_id' => $log->target_public_id,
            'before_state' => is_array($log->before_state) ? (object) $log->before_state : null,
            'after_state' => is_array($log->after_state) ? (object) $log->after_state : null,
            'reason' => $log->reason,
            'created_at' => $log->created_at?->toIso8601String(),
        ])->all();

        return ApiResponse::success($items, [
            'pagination' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }
}
