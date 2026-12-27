<?php

declare(strict_types=1);

namespace App\Services;

/**
 * Lightweight deterministic server-side content safety screener.
 * Clean, sincere visitor notes auto-publish immediately so the community feels alive,
 * while HTML/XSS probes, external spam links, flood repetition, or abusive terms are
 * automatically held in moderation (pending / in_review) for admin review.
 */
final class ContentSafetyService
{
    private const BLOCKED_PATTERNS = [
        // HTML tags or script/XSS payloads
        '/<\s*\/?\s*[a-z][^>]*>/i',
        '/javascript\s*:/i',
        '/on(?:error|load|click|mouseover)\s*=/i',
        // External spam links / phishing URLs
        '/(?:https?:\/\/|www\.)\S+/i',
        '/\b[a-z0-9-]+\.(?:com|net|org|xyz|ru|io|gg|me|ly|co)\/\S+/i',
        // Severe spam character flooding (10+ identical chars in a row)
        '/(.)\1{9,}/u',
        // Explicit profanity / abusive slurs
        '/\b(?:fuck(?:ing|er|ed|s)?|shit(?:ty|s)?|bitch(?:es)?|cunt|asshole|motherfucker|nigg(?:er|a)s?|faggot|kys|kill\s+yourself|putangina|gago|tangina)\b/i',
    ];

    /**
     * Returns true when every provided raw text field passes automated safety checks
     * and may be published immediately (still subject to community reporting & admin moderation).
     */
    public function isSafeForAutoPublish(string ...$rawFields): bool
    {
        foreach ($rawFields as $field) {
            if ($field === '') {
                continue;
            }
            foreach (self::BLOCKED_PATTERNS as $pattern) {
                if (preg_match($pattern, $field) === 1) {
                    return false;
                }
            }
        }

        return true;
    }
}
