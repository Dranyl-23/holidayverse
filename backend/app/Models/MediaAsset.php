<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class MediaAsset extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'public_id',
        'storage_disk',
        'storage_path',
        'mime_type',
        'size_bytes',
        'width',
        'height',
        'sha256',
        'scan_status',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'size_bytes' => 'integer',
            'width' => 'integer',
            'height' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (MediaAsset $asset): void {
            if (! is_string($asset->public_id) || $asset->public_id === '') {
                $asset->public_id = (string) Str::ulid();
            }
        });
    }
}
