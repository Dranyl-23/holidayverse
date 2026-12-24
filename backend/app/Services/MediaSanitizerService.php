<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\MediaAsset;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Hardened Memory Lane image upload sanitizer (OWASP file upload defense-in-depth).
 * - Validates file size (<= 5 MB) and real magic-byte MIME via finfo (strictly JPEG/PNG/WebP; rejects SVG).
 * - Re-encodes image via GD to strip all EXIF/GPS metadata and polyglot payloads.
 * - Stores strictly outside webroot (storage/app/private/memories/).
 * - Refuses uploads cleanly (R-04 contingency) if GD is unavailable rather than storing raw unsanitized bytes.
 */
final class MediaSanitizerService
{
    public const MAX_UPLOAD_BYTES = 5_242_880; // 5 MB

    public const MAX_DIMENSION_PX = 1920;

    /**
     * @var list<string>
     */
    public const ALLOWED_MIMES = [
        'image/jpeg',
        'image/png',
        'image/webp',
    ];

    public function isSanitizerAvailable(): bool
    {
        return extension_loaded('gd') && function_exists('imagecreatefromstring');
    }

    public function sanitizeAndStore(UploadedFile $file): MediaAsset
    {
        if (! $this->isSanitizerAvailable()) {
            throw new RuntimeException('UPLOAD_SANITIZER_UNAVAILABLE');
        }

        if (! $file->isValid()) {
            throw new RuntimeException('INVALID_UPLOAD');
        }

        $size = $file->getSize();
        if (! is_int($size) || $size <= 0 || $size > self::MAX_UPLOAD_BYTES) {
            throw new RuntimeException('FILE_TOO_LARGE');
        }

        $realPath = $file->getRealPath();
        if ($realPath === false) {
            throw new RuntimeException('INVALID_UPLOAD');
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $detectedMime = $finfo->file($realPath);
        if (! is_string($detectedMime) || ! in_array($detectedMime, self::ALLOWED_MIMES, true)) {
            throw new RuntimeException('UNSUPPORTED_MEDIA_TYPE');
        }

        $rawBytes = file_get_contents($realPath);
        if ($rawBytes === false) {
            throw new RuntimeException('INVALID_UPLOAD');
        }

        $source = @imagecreatefromstring($rawBytes);
        if ($source === false) {
            throw new RuntimeException('UNSUPPORTED_MEDIA_TYPE');
        }

        try {
            $srcW = imagesx($source);
            $srcH = imagesy($source);
            if ($srcW <= 0 || $srcH <= 0) {
                throw new RuntimeException('UNSUPPORTED_MEDIA_TYPE');
            }

            $scale = min(1.0, self::MAX_DIMENSION_PX / max($srcW, $srcH));
            $dstW = max(1, (int) round($srcW * $scale));
            $dstH = max(1, (int) round($srcH * $scale));

            $canvas = imagecreatetruecolor($dstW, $dstH);
            if ($canvas === false) {
                throw new RuntimeException('IMAGE_PROCESSING_FAILED');
            }

            try {
                imagecopyresampled($canvas, $source, 0, 0, 0, 0, $dstW, $dstH, $srcW, $srcH);

                ob_start();
                $useWebp = function_exists('imagewebp');
                $encodedOk = $useWebp ? imagewebp($canvas, null, 84) : imagejpeg($canvas, null, 86);
                $cleanBytes = ob_get_clean();

                if (! $encodedOk || ! is_string($cleanBytes) || $cleanBytes === '') {
                    throw new RuntimeException('IMAGE_PROCESSING_FAILED');
                }

                $publicId = (string) Str::ulid();
                $ext = $useWebp ? 'webp' : 'jpg';
                $outMime = $useWebp ? 'image/webp' : 'image/jpeg';
                $relativePath = "memories/{$publicId}.{$ext}";

                Storage::disk('local')->put($relativePath, $cleanBytes);

                return MediaAsset::query()->create([
                    'public_id' => $publicId,
                    'storage_disk' => 'local',
                    'storage_path' => $relativePath,
                    'mime_type' => $outMime,
                    'size_bytes' => strlen($cleanBytes),
                    'width' => $dstW,
                    'height' => $dstH,
                    'sha256' => hash('sha256', $cleanBytes),
                    'scan_status' => 'clean',
                ]);
            } finally {
                imagedestroy($canvas);
            }
        } finally {
            imagedestroy($source);
        }
    }
}
