<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\ModerationStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class KindnessMessage extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'public_id',
        'parent_id',
        'message_type',
        'content',
        'display_alias',
        'moderation_status',
        'report_count',
        'warmth_count',
        'submitter_hash',
        'moderated_at',
        'moderated_by',
    ];

    /**
     * @var list<string>
     */
    protected $hidden = [
        'id',
        'parent_id',
        'submitter_hash',
        'moderated_by',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'moderation_status' => ModerationStatus::class,
            'report_count' => 'integer',
            'warmth_count' => 'integer',
            'moderated_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (KindnessMessage $msg): void {
            if (! is_string($msg->public_id) || $msg->public_id === '') {
                $msg->public_id = (string) Str::ulid();
            }
        });
    }

    /**
     * @return BelongsTo<self, $this>
     */
    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    /**
     * @return HasMany<self, $this>
     */
    public function approvedReplies(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id')
            ->where('moderation_status', ModerationStatus::Approved->value)
            ->orderBy('created_at');
    }

    /**
     * @param  Builder<self>  $query
     * @return Builder<self>
     */
    public function scopeApproved(Builder $query): Builder
    {
        return $query->where('moderation_status', ModerationStatus::Approved->value);
    }
}
