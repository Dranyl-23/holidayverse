<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\ContentVisibility;
use App\Enums\ModerationStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Wish extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'public_id',
        'content',
        'display_alias',
        'visibility',
        'moderation_status',
        'report_count',
        'warmth_count',
        'access_token_hash',
        'submitter_hash',
        'moderated_at',
        'moderated_by',
    ];

    /**
     * @var list<string>
     */
    protected $hidden = [
        'id',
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
            'warmth_count' => 'integer',
            'moderated_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Wish $wish): void {
            if (! is_string($wish->public_id) || $wish->public_id === '') {
                $wish->public_id = (string) Str::ulid();
            }
        });
    }

    /**
     * Mandatory scope ensuring private or unmoderated wishes NEVER appear in public listings.
     *
     * @param  Builder<self>  $query
     * @return Builder<self>
     */
    public function scopePublicApproved(Builder $query): Builder
    {
        return $query
            ->where('visibility', ContentVisibility::Public->value)
            ->where('moderation_status', ModerationStatus::Approved->value);
    }
}
