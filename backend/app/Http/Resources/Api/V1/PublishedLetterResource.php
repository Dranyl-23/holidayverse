<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use App\Models\Letter;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Letter
 */
final class PublishedLetterResource extends JsonResource
{
    /**
     * Public letter representation — strictly omits internal auto-increment IDs and editorial internals.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'public_id' => $this->public_id,
            'category' => [
                'slug' => $this->category?->slug ?? '',
                'name' => $this->category?->name ?? '',
            ],
            'title' => $this->title,
            'recipient_name' => $this->recipient_name,
            'body' => $this->body,
            'attribution' => $this->attribution,
            'is_private' => (bool) $this->is_private,
            'tags' => array_values(is_array($this->tags) ? $this->tags : []),
            'published_at' => $this->published_at?->toIso8601String() ?? '',
        ];
    }
}
