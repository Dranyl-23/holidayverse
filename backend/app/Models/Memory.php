<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\ContentVisibility;
use App\Enums\ModerationStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class Memory extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'public_id',
        'entry_type',
        'title',
        'body',
        'media_asset_id',
        'visibility',
        'moderation_status',
        'report_count',
        'access_token_hash',
        'unlock_at',
        'submitter_hash',
        'moderated_at',
        'moderated_by',
    ];

    /**
     * @var list<string>
     */
    protected $hidden = [
        'id',
        'media_asset_id',
        'access_token_hash',
        'submitter_hash',
        'moderated_by',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'visibility' => ContentVisibility::class,
            'moderation_status' => ModerationStatus::class,
            'report_count' => 'integer',
            'unlock_at' => 'datetime',
            'moderated_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Memory $memory): void {
            if (! is_string($memory->public_id) || $memory->public_id === '') {
                $memory->public_id = (string) Str::ulid();
            }
        });
    }

    /**
     * @return BelongsTo<MediaAsset, $this>
     */
    public function mediaAsset(): BelongsTo
    {
        return $this->belongsTo(MediaAsset::class, 'media_asset_id');
    }

    public function isTimeLocked(): bool
    {
        return $this->unlock_at !== null && $this->unlock_at->isFuture();
    }

    /**
     * @param  Builder<self>  $query
     * @return Builder<self>
     */
    public function scopePublicApproved(Builder $query): Builder
    {
        return $query
            ->where('visibility', ContentVisibility::Public->value)
            ->where('moderation_status', ModerationStatus::Approved->value)
            ->where(fn (Builder $q): Builder => $q->whereNull('unlock_at')->orWhere('unlock_at', '<=', now()));
    }
}
