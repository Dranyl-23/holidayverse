<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AnalyticsEvent extends Model
{
    /** @var list<string> */
    protected $fillable = [
        'event_type',
        'destination_id',
        'event_date',
        'event_count',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'event_date' => 'date',
            'event_count' => 'integer',
        ];
    }
}
