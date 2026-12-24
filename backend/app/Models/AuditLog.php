<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;
use LogicException;

/**
 * Append-only immutable administrative audit log.
 * Updates and deletions of persisted audit records are explicitly blocked.
 */
class AuditLog extends Model
{
    public const UPDATED_AT = null;

    /** @var list<string> */
    protected $fillable = [
        'public_id',
        'actor_user_id',
        'actor_email',
        'actor_role',
        'action',
        'target_type',
        'target_public_id',
        'before_state',
        'after_state',
        'reason',
        'ip_hash',
        'created_at',
    ];

    /** @var list<string> */
    protected $hidden = ['id', 'actor_user_id', 'ip_hash'];

    protected static function booted(): void
    {
        static::creating(function (self $log): void {
            if (! $log->public_id) {
                $log->public_id = (string) Str::ulid();
            }
        });

        static::updating(function (): never {
            throw new LogicException('Audit logs are immutable and cannot be modified.');
        });

        static::deleting(function (): never {
            throw new LogicException('Audit logs are immutable and cannot be deleted.');
        });
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'before_state' => 'array',
            'after_state' => 'array',
            'created_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_user_id');
    }
}
