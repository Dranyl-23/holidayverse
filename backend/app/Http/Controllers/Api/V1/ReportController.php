<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\ModerationStatus;
use App\Http\Controllers\Controller;
use App\Models\CabinMessage;
use App\Models\ContentReport;
use App\Models\KindnessMessage;
use App\Models\Memory;
use App\Models\Wish;
use App\Services\SubmitterHashService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class ReportController extends Controller
{
    public const AUTO_HIDE_THRESHOLD = 3;

    public function store(Request $request, SubmitterHashService $hasher): JsonResponse
    {
        $validated = $request->validate([
            'target_type' => ['required', 'in:wish,kindness,memory,cabin'],
            'target_public_id' => ['required', 'string', 'size:26'],
            'reason_code' => ['required', 'in:spam,harassment,inappropriate,personal_info,other'],
            'details' => ['nullable', 'string', 'max:300'],
        ]);

        $targetType = (string) $validated['target_type'];
        $publicId = strtoupper(trim((string) $validated['target_public_id']));
        $reporterHash = $hasher->hashForRequest($request);
        $cleanDetails = isset($validated['details']) && is_string($validated['details'])
            ? $hasher->sanitizePlainText($validated['details'])
            : null;
        if ($cleanDetails === '') {
            $cleanDetails = null;
        }

        if ((string) $validated['reason_code'] === 'other' && mb_strlen((string) $cleanDetails) < 6) {
            return ApiResponse::error(
                'VALIDATION_ERROR',
                'Please include a brief explanation (at least 6 characters) when choosing Something else.',
                422,
            );
        }

        $targetModel = match ($targetType) {
            'wish' => Wish::query()->publicApproved()->where('public_id', $publicId)->first(),
            'kindness' => KindnessMessage::query()->approved()->where('public_id', $publicId)->first(),
            'memory' => Memory::query()->publicApproved()->where('public_id', $publicId)->first(),
            'cabin' => CabinMessage::query()->approved()->where('public_id', $publicId)->first(),
            default => null,
        };

        if ($targetModel === null) {
            return ApiResponse::error('TARGET_NOT_FOUND', 'The item you tried to report is not available.', 404);
        }

        // Prevent a single visitor from self-triggering AUTO_HIDE_THRESHOLD via repeated reports
        $existingOpen = ContentReport::query()
            ->where('reportable_type', $targetType)
            ->where('reportable_id', $targetModel->id)
            ->where('reporter_hash', $reporterHash)
            ->where('status', 'open')
            ->first();

        if ($existingOpen !== null) {
            return ApiResponse::success([
                'public_id' => $existingOpen->public_id,
                'status' => $existingOpen->status,
                'already_reported' => true,
                'message' => 'You have already reported this note. Moderators will review it shortly.',
            ], [], 200);
        }

        $report = DB::transaction(function () use ($targetModel, $targetType, $validated, $cleanDetails, $reporterHash): ContentReport {
            $created = ContentReport::query()->create([
                'reportable_type' => $targetType,
                'reportable_id' => $targetModel->id,
                'reason_code' => (string) $validated['reason_code'],
                'details' => $cleanDetails,
                'status' => 'open',
                'reporter_hash' => $reporterHash,
            ]);

            $targetModel->increment('report_count');
            $targetModel->refresh();

            // Automatically return content to pending moderation once threshold is reached
            if ($targetModel->report_count >= self::AUTO_HIDE_THRESHOLD) {
                $targetModel->update([
                    'moderation_status' => ModerationStatus::Pending->value,
                ]);
            }

            return $created;
        });

        return ApiResponse::success([
            'public_id' => $report->public_id,
            'status' => $report->status,
            'message' => 'Thank you. Your report has been recorded for moderator review.',
        ], [], 201);
    }
}
