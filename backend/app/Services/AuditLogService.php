<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\AdminRole;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\Request;

class AuditLogService
{
    public function __construct(
        private readonly SubmitterHashService $hashService,
    ) {}

    /**
     * Appends an immutable audit entry capturing actor, role, action, target public ID,
     * before/after state snapshots, and optional moderation/editorial reason.
     *
     * @param  array<string, mixed>|null  $beforeState
     * @param  array<string, mixed>|null  $afterState
     */
    public function record(
        User $actor,
        string $action,
        string $targetType,
        ?string $targetPublicId = null,
        ?array $beforeState = null,
        ?array $afterState = null,
        ?string $reason = null,
        ?Request $request = null,
    ): AuditLog {
        $role = $actor->role instanceof AdminRole ? $actor->role->value : (string) $actor->role;
        $cleanReason = $reason !== null ? $this->hashService->sanitizePlainText($reason) : null;

        return AuditLog::query()->create([
            'actor_user_id' => $actor->id,
            'actor_email' => $actor->email,
            'actor_role' => $role,
            'action' => $action,
            'target_type' => $targetType,
            'target_public_id' => $targetPublicId,
            'before_state' => $beforeState,
            'after_state' => $afterState,
            'reason' => $cleanReason !== '' ? $cleanReason : null,
            'ip_hash' => $request ? $this->hashService->hashForRequest($request) : null,
        ]);
    }
}
