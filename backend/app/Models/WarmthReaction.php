<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WarmthReaction extends Model
{
    public const UPDATED_AT = null;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'target_type',
        'target_id',
        'reactor_hash',
        'created_at',
    ];

    /**
     * @var list<string>
     */
    protected $hidden = [
        'id',
        'target_id',
        'reactor_hash',
    ];
}
