<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\ContentVisibility;
use App\Enums\ModerationStatus;
use App\Http\Controllers\Controller;
use App\Models\CelebrationResolution;
use App\Models\ContentReport;
use App\Models\KindnessMessage;
use App\Models\Memory;
use App\Models\User;
use App\Models\Wish;
use App\Services\AuditLogService;
use App\Support\ApiResponse;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class AdminModerationController extends Controller
{
    private const ULID_REGEX = '/^[0-9A-HJKMNP-TV-Z]{26}$/';

    public function __construct(
        private readonly AuditLogService $auditLogService,
    ) {}

    /**
     * Returns public UGC moderation queue and open abuse reports.
     * STRICT PRIVACY: Private wishes, private resolutions, and private time capsules are NEVER included.
     */
    public function queue(Request $request): JsonResponse
    {
        Gate::authorize('moderate-ugc');

        $type = (string) $request->query('type', 'all');
        $status = (string) $request->query('status', ModerationStatus::Pending->value);
        if (! in_array($status, [ModerationStatus::Pending->value, ModerationStatus::Approved->value, ModerationStatus::Rejected->value], true)) {
            $status = ModerationStatus::Pending->value;
        }

        $items = [];

        if ($type === 'all' || $type === 'wish') {
            $wishes = Wish::query()
                ->where('visibility', ContentVisibility::Public->value)
                ->where('moderation_status', $status)
                ->orderByDesc('report_count')
                ->orderBy('created_at')
                ->limit(40)
                ->get();

            foreach ($wishes as $w) {
                $items[] = [
                    'item_type' => 'wish',
                    'public_id' => $w->public_id,
                    'title' => null,
                    'content' => $w->content,
                    'display_alias' => $w->display_alias,
                    'moderation_status' => $w->moderation_status instanceof ModerationStatus ? $w->moderation_status->value : (string) $w->moderation_status,
                    'report_count' => (int) $w->report_count,
                    'created_at' => $w->created_at?->toIso8601String(),
                ];
            }
        }

        if ($type === 'all' || $type === 'kindness_message') {
            $notes = KindnessMessage::query()
                ->where('moderation_status', $status)
                ->orderByDesc('report_count')
                ->orderBy('created_at')
                ->limit(40)
                ->get();

            foreach ($notes as $k) {
                $items[] = [
                    'item_type' => 'kindness_message',
                    'public_id' => $k->public_id,
                    'title' => ucfirst($k->message_type),
                    'content' => $k->content,
                    'display_alias' => $k->display_alias,
                    'moderation_status' => $k->moderation_status instanceof ModerationStatus ? $k->moderation_status->value : (string) $k->moderation_status,
                    'report_count' => (int) $k->report_count,
                    'created_at' => $k->created_at?->toIso8601String(),
                ];
            }
        }

        if ($type === 'all' || $type === 'memory') {
            $memories = Memory::query()
                ->where('visibility', ContentVisibility::Public->value)
                ->where('moderation_status', $status)
                ->orderByDesc('report_count')
                ->orderBy('created_at')
                ->limit(40)
                ->get();

            foreach ($memories as $m) {
                $items[] = [
                    'item_type' => 'memory',
                    'public_id' => $m->public_id,
                    'title' => $m->title,
                    'content' => $m->body,
                    'display_alias' => null,
                    'moderation_status' => $m->moderation_status instanceof ModerationStatus ? $m->moderation_status->value : (string) $m->moderation_status,
                    'report_count' => (int) $m->report_count,
                    'created_at' => $m->created_at?->toIso8601String(),
                ];
            }
        }

        if ($type === 'all' || $type === 'resolution') {
            $resolutions = CelebrationResolution::query()
                ->where('visibility', ContentVisibility::Public->value)
                ->where('moderation_status', $status)
                ->orderBy('created_at')
                ->limit(40)
                ->get();

            foreach ($resolutions as $r) {
                $items[] = [
                    'item_type' => 'resolution',
                    'public_id' => $r->public_id,
                    'title' => '2027 Resolution',
                    'content' => $r->content,
                    'display_alias' => $r->display_alias,
                    'moderation_status' => $r->moderation_status instanceof ModerationStatus ? $r->moderation_status->value : (string) $r->moderation_status,
                    'report_count' => 0,
                    'created_at' => $r->created_at?->toIso8601String(),
                ];
            }
        }

        $reports = [];
        if ($type === 'all' || $type === 'report') {
            $openReports = ContentReport::query()
                ->where('status', 'open')
                ->orderBy('created_at')
                ->limit(40)
                ->get();

            // Batch-load all report targets grouped by type to eliminate N+1 queries
            $targetsByKey = $this->preloadTargetsForReports($openReports);

            foreach ($openReports as $rep) {
                $lookupKey = $this->normalizeReportTargetType($rep->reportable_type).':'.((int) $rep->reportable_id);
                $target = $targetsByKey[$lookupKey] ?? null;
                $reports[] = [
                    'report_id' => $rep->id,
                    'reportable_type' => $rep->reportable_type,
                    'target_public_id' => $target?->getAttribute('public_id'),
                    'target_excerpt' => $this->extractExcerpt($target),
                    'reason' => $rep->reason_code,
                    'details' => $rep->details,
                    'status' => $rep->status,
                    'created_at' => $rep->created_at?->toIso8601String(),
                ];
            }
        }

        return ApiResponse::success([
            'items' => $items,
            'reports' => $reports,
        ]);
    }

    public function decide(Request $request): JsonResponse
    {
        Gate::authorize('moderate-ugc');

        $validated = $request->validate([
            'type' => ['required', Rule::in(['wish', 'kindness_message', 'memory', 'resolution'])],
            'public_id' => ['required', 'string', 'regex:'.self::ULID_REGEX],
            'decision' => ['required', Rule::in(['approve', 'reject'])],
            'reason' => ['nullable', 'string', 'max:300'],
        ]);

        $type = (string) $validated['type'];
        $publicId = (string) $validated['public_id'];
        $decision = (string) $validated['decision'];
        $target = $this->findPublicTargetByUlid($type, $publicId);

        if (! $target) {
            return ApiResponse::error('MODERATION_ITEM_NOT_FOUND', 'Public moderation item not found.', 404);
        }

        /** @var User $actor */
        $actor = $request->user();
        $nextStatus = $decision === 'approve' ? ModerationStatus::Approved : ModerationStatus::Rejected;
        $prevRaw = $target->getAttribute('moderation_status');
        $prevStatus = $prevRaw instanceof ModerationStatus ? $prevRaw->value : (string) $prevRaw;

        DB::transaction(function () use ($target, $type, $nextStatus, $actor, $decision, $prevStatus, $validated, $request): void {
            $target->setAttribute('moderation_status', $nextStatus);
            $target->setAttribute('moderated_by', $actor->id);
            $target->setAttribute('moderated_at', now());
            $target->save();

            // Close open reports linked to this content item
            $reportTypes = $type === 'kindness_message' ? ['kindness', 'kindness_message'] : [$type];
            ContentReport::query()
                ->whereIn('reportable_type', $reportTypes)
                ->where('reportable_id', $target->getKey())
                ->where('status', 'open')
                ->update([
                    'status' => 'resolved',
                    'resolved_by' => $actor->id,
                    'resolved_at' => now(),
                ]);

            $this->auditLogService->record(
                actor: $actor,
                action: 'moderation.'.$decision,
                targetType: $type,
                targetPublicId: (string) $target->getAttribute('public_id'),
                beforeState: ['moderation_status' => $prevStatus],
                afterState: ['moderation_status' => $nextStatus->value],
                reason: isset($validated['reason']) ? (string) $validated['reason'] : null,
                request: $request,
            );
        });

        return ApiResponse::success([
            'type' => $type,
            'public_id' => $publicId,
            'moderation_status' => $nextStatus->value,
        ]);
    }

    public function resolveReport(Request $request, int $reportId): JsonResponse
    {
        Gate::authorize('moderate-ugc');

        $report = ContentReport::query()->find($reportId);
        if (! $report) {
            return ApiResponse::error('REPORT_NOT_FOUND', 'Report not found.', 404);
        }

        $validated = $request->validate([
            'action' => ['required', Rule::in(['keep', 'hide_content'])],
            'reason' => ['nullable', 'string', 'max:300'],
        ]);

        /** @var User $actor */
        $actor = $request->user();
        $action = (string) $validated['action'];
        $target = $this->findTargetByInternalId($report->reportable_type, (int) $report->reportable_id);

        DB::transaction(function () use ($report, $target, $action, $actor, $validated, $request): void {
            $beforeStatus = $target?->getAttribute('moderation_status');
            $beforeStr = $beforeStatus instanceof ModerationStatus ? $beforeStatus->value : (string) $beforeStatus;

            if ($action === 'hide_content' && $target) {
                $target->setAttribute('moderation_status', ModerationStatus::Rejected);
                $target->setAttribute('moderated_by', $actor->id);
                $target->setAttribute('moderated_at', now());
                $target->save();
            }

            $report->status = 'resolved';
            $report->resolved_by = $actor->id;
            $report->resolved_at = now();
            $report->save();

            // Resolve any duplicate open reports for the same content item when hiding content
            if ($action === 'hide_content' && $target) {
                ContentReport::query()
                    ->where('reportable_type', $report->reportable_type)
                    ->where('reportable_id', $target->getKey())
                    ->where('status', 'open')
                    ->update([
                        'status' => 'resolved',
                        'resolved_by' => $actor->id,
                        'resolved_at' => now(),
                    ]);
            }

            $this->auditLogService->record(
                actor: $actor,
                action: 'report.resolve',
                targetType: $report->reportable_type,
                targetPublicId: $target ? (string) $target->getAttribute('public_id') : null,
                beforeState: ['report_status' => 'open', 'moderation_status' => $beforeStr],
                afterState: [
                    'report_status' => 'resolved',
                    'resolution_action' => $action,
                    'moderation_status' => $action === 'hide_content' ? ModerationStatus::Rejected->value : $beforeStr,
                ],
                reason: isset($validated['reason']) ? (string) $validated['reason'] : null,
                request: $request,
            );
        });

        return ApiResponse::success([
            'report_id' => $report->id,
            'status' => 'resolved',
            'action' => $action,
        ]);
    }

    private function findPublicTargetByUlid(string $type, string $publicId): ?Model
    {
        return match ($type) {
            'wish' => Wish::query()
                ->where('public_id', $publicId)
                ->where('visibility', ContentVisibility::Public->value)
                ->first(),
            'kindness_message' => KindnessMessage::query()
                ->where('public_id', $publicId)
                ->first(),
            'memory' => Memory::query()
                ->where('public_id', $publicId)
                ->where('visibility', ContentVisibility::Public->value)
                ->first(),
            'resolution' => CelebrationResolution::query()
                ->where('public_id', $publicId)
                ->where('visibility', ContentVisibility::Public->value)
                ->first(),
            default => null,
        };
    }

    /**
     * Batch-load public targets for open reports in at most one query per target type (eliminates N+1).
     *
     * @param  Collection<int, ContentReport>  $reports
     * @return array<string, Model>
     */
    private function preloadTargetsForReports(Collection $reports): array
    {
        /** @var array<string, list<int>> $idsByType */
        $idsByType = [];
        foreach ($reports as $rep) {
            $norm = $this->normalizeReportTargetType($rep->reportable_type);
            $idsByType[$norm][] = (int) $rep->reportable_id;
        }

        /** @var array<string, Model> $resolved */
        $resolved = [];

        foreach ($idsByType as $normType => $ids) {
            $uniqueIds = array_values(array_unique($ids));
            if ($uniqueIds === []) {
                continue;
            }

            $rows = match ($normType) {
                'wish' => Wish::query()
                    ->whereIn('id', $uniqueIds)
                    ->where('visibility', ContentVisibility::Public->value)
                    ->get(),
                'kindness' => KindnessMessage::query()
                    ->whereIn('id', $uniqueIds)
                    ->get(),
                'memory' => Memory::query()
                    ->whereIn('id', $uniqueIds)
                    ->where('visibility', ContentVisibility::Public->value)
                    ->get(),
                'resolution' => CelebrationResolution::query()
                    ->whereIn('id', $uniqueIds)
                    ->where('visibility', ContentVisibility::Public->value)
                    ->get(),
                default => collect(),
            };

            foreach ($rows as $row) {
                $resolved[$normType.':'.((int) $row->getKey())] = $row;
            }
        }

        return $resolved;
    }

    private function normalizeReportTargetType(string $type): string
    {
        return match ($type) {
            'kindness', 'kindness_message' => 'kindness',
            default => $type,
        };
    }

    private function findTargetByInternalId(string $type, int $id): ?Model
    {
        return match ($type) {
            'wish' => Wish::query()->where('id', $id)->where('visibility', ContentVisibility::Public->value)->first(),
            'kindness', 'kindness_message' => KindnessMessage::query()->find($id),
            'memory' => Memory::query()->where('id', $id)->where('visibility', ContentVisibility::Public->value)->first(),
            'resolution' => CelebrationResolution::query()->where('id', $id)->where('visibility', ContentVisibility::Public->value)->first(),
            default => null,
        };
    }

    private function extractExcerpt(?Model $target): string
    {
        if (! $target) {
            return '(Content unavailable)';
        }

        $text = (string) ($target->getAttribute('content') ?? $target->getAttribute('body') ?? $target->getAttribute('title') ?? '');

        return mb_strlen($text) > 160 ? mb_substr($text, 0, 157).'...' : $text;
    }
}
