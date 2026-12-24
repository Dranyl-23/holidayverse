<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\ContentVisibility;
use App\Enums\LetterStatus;
use App\Enums\ModerationStatus;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\CelebrationResolution;
use App\Models\ContentReport;
use App\Models\Gift;
use App\Models\KindnessMessage;
use App\Models\Letter;
use App\Models\Memory;
use App\Models\User;
use App\Models\Wish;
use App\Services\AnalyticsService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class AdminDashboardController extends Controller
{
    public function __construct(
        private readonly AnalyticsService $analyticsService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        Gate::authorize('access-admin');

        /** @var User $user */
        $user = $request->user();

        $pendingWishes = Wish::query()
            ->where('visibility', ContentVisibility::Public->value)
            ->where('moderation_status', ModerationStatus::Pending->value)
            ->count();

        $pendingKindness = KindnessMessage::query()
            ->where('moderation_status', ModerationStatus::Pending->value)
            ->count();

        $pendingMemories = Memory::query()
            ->where('visibility', ContentVisibility::Public->value)
            ->where('moderation_status', ModerationStatus::Pending->value)
            ->count();

        $pendingResolutions = CelebrationResolution::query()
            ->where('visibility', ContentVisibility::Public->value)
            ->where('moderation_status', ModerationStatus::Pending->value)
            ->count();

        $openReports = ContentReport::query()
            ->where('status', 'open')
            ->count();

        return ApiResponse::success([
            'letters' => [
                'total' => Letter::query()->count(),
                'published' => Letter::query()->where('status', LetterStatus::Published->value)->count(),
                'in_review' => Letter::query()->where('status', LetterStatus::InReview->value)->count(),
                'draft' => Letter::query()->where('status', LetterStatus::Draft->value)->count(),
                'archived' => Letter::query()->where('status', LetterStatus::Archived->value)->count(),
            ],
            'gifts' => [
                'total' => Gift::query()->count(),
                'active' => Gift::query()->where('is_active', true)->count(),
            ],
            'moderation' => [
                'pending_wishes' => $pendingWishes,
                'pending_kindness' => $pendingKindness,
                'pending_memories' => $pendingMemories,
                'pending_resolutions' => $pendingResolutions,
                'open_reports' => $openReports,
                'total_pending' => $pendingWishes + $pendingKindness + $pendingMemories + $pendingResolutions + $openReports,
            ],
            'analytics' => $this->analyticsService->summarizeRecent(30),
            'audit_total' => $user->canManageSystem() ? AuditLog::query()->count() : null,
        ]);
    }
}
