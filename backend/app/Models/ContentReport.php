<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class ContentReport extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'public_id',
        'reportable_type',
        'reportable_id',
        'reason_code',
        'details',
        'status',
        'reporter_hash',
        'resolved_by',
        'resolved_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'reportable_id' => 'integer',
            'resolved_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (ContentReport $report): void {
            if (! is_string($report->public_id) || $report->public_id === '') {
                $report->public_id = (string) Str::ulid();
            }
        });
    }
}
