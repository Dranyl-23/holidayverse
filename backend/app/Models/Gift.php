<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Gift extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'public_id',
        'category',
        'title',
        'description',
        'payload_type',
        'payload',
        'weight',
        'is_active',
        'available_from',
        'available_until',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'payload' => 'array',
            'weight' => 'integer',
            'is_active' => 'boolean',
            'available_from' => 'datetime',
            'available_until' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Gift $gift): void {
            if (! is_string($gift->public_id) || $gift->public_id === '') {
                $gift->public_id = (string) Str::ulid();
            }
        });
    }

    /**
     * @param  Builder<self>  $query
     * @return Builder<self>
     */
    public function scopeEligible(Builder $query): Builder
    {
        $now = now();

        return $query
            ->where('is_active', true)
            ->where(fn (Builder $q): Builder => $q->whereNull('available_from')->orWhere('available_from', '<=', $now))
            ->where(fn (Builder $q): Builder => $q->whereNull('available_until')->orWhere('available_until', '>=', $now));
    }
}
