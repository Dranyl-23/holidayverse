<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\LetterStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class Letter extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'public_id',
        'category_id',
        'title',
        'body',
        'attribution',
        'tags',
        'status',
        'author_id',
        'reviewed_by',
        'reviewed_at',
        'published_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'tags' => 'array',
            'status' => LetterStatus::class,
            'reviewed_at' => 'datetime',
            'published_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Letter $letter): void {
            if (! is_string($letter->public_id) || $letter->public_id === '') {
                $letter->public_id = (string) Str::ulid();
            }
        });
    }

    /**
     * @return BelongsTo<LetterCategory, $this>
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(LetterCategory::class, 'category_id');
    }

    /**
     * Strictly restricts public access to published letters whose publish timestamp has arrived.
     *
     * @param  Builder<self>  $query
     * @return Builder<self>
     */
    public function scopePublished(Builder $query): Builder
    {
        return $query
            ->where('status', LetterStatus::Published->value)
            ->whereNotNull('published_at')
            ->where('published_at', '<=', now())
            ->whereHas('category', fn (Builder $q): Builder => $q->where('is_active', true));
    }
}
