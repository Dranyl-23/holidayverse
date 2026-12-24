<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

final class RandomLetterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'category' => ['nullable', 'string', 'max:64', 'regex:/^[a-z0-9-]+$/'],
            'exclude' => ['nullable'],
        ];
    }

    public function categorySlug(): ?string
    {
        $val = $this->validated('category');

        return is_string($val) && $val !== '' ? $val : null;
    }

    /**
     * Parses comma-separated or array ULID exclusion list safely (bounded to max 50 items).
     *
     * @return list<string>
     */
    public function excludePublicIds(): array
    {
        $raw = $this->query('exclude');
        $candidates = [];

        if (is_string($raw) && $raw !== '') {
            $candidates = explode(',', $raw);
        } elseif (is_array($raw)) {
            $candidates = $raw;
        }

        $clean = [];
        foreach ($candidates as $item) {
            if (! is_string($item)) {
                continue;
            }
            $trimmed = strtoupper(trim($item));
            if (preg_match('/^[0-9A-HJKMNP-TV-Z]{26}$/', $trimmed) === 1) {
                $clean[] = $trimmed;
            }
            if (count($clean) >= 50) {
                break;
            }
        }

        return array_values(array_unique($clean));
    }
}
