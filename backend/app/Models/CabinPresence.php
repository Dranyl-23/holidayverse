<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class CabinPresence extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'session_token',
        'display_name',
        'mood',
        'seat',
        'last_seen_at',
    ];

    /**
     * @var list<string>
     */
    protected $hidden = [
        'id',
        'session_token',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'last_seen_at' => 'datetime',
        ];
    }

    /**
     * @param  Builder<self>  $query
     * @return Builder<self>
     */
    public function scopeActive(Builder $query): Builder
    {
        return $query->where('last_seen_at', '>=', now()->subSeconds(75));
    }
}
