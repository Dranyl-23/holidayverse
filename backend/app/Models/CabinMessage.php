<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\ModerationStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class CabinMessage extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'public_id',
        'session_token',
        'display_name',
        'kind',
        'body',
        'reaction_key',
        'moderation_status',
        'report_count',
        'submitter_hash',
        'moderated_at',
    ];

    /**
     * @var list<string>
     */
    protected $hidden = [
        'id',
        'session_token',
        'submitter_hash',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'moderation_status' => ModerationStatus::class,
            'report_count' => 'integer',
            'moderated_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (CabinMessage $msg): void {
            if (! is_string($msg->public_id) || $msg->public_id === '') {
                $msg->public_id = (string) Str::ulid();
            }
        });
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
