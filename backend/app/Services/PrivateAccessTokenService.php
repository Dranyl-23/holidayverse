<?php

declare(strict_types=1);

namespace App\Services;

/**
 * Issues 256-bit cryptographically random private retrieval tokens returned once on creation.
 * Only SHA-256 hashes are stored in MySQL; verification is strictly constant-time.
 */
final class PrivateAccessTokenService
{
    /**
     * @return array{plain: string, hash: string}
     */
    public function issue(): array
    {
        $plain = bin2hex(random_bytes(32));

        return [
            'plain' => $plain,
            'hash' => $this->hash($plain),
        ];
    }

    public function hash(string $plainToken): string
    {
        return hash('sha256', trim($plainToken));
    }

    public function verify(?string $providedPlainToken, ?string $storedHash): bool
    {
        if (! is_string($providedPlainToken) || trim($providedPlainToken) === '' || ! is_string($storedHash) || $storedHash === '') {
            return false;
        }

        return hash_equals($storedHash, $this->hash($providedPlainToken));
    }
}
