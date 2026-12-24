<?php

declare(strict_types=1);

use App\Http\Controllers\Api\V1\CelebrationController;
use App\Http\Controllers\Api\V1\GiftController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\KindnessController;
use App\Http\Controllers\Api\V1\LetterController;
use App\Http\Controllers\Api\V1\MemoryController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\WishController;
use App\Http\Controllers\Api\V1\WorldConfigController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')
    ->middleware('throttle:60,1')
    ->group(function (): void {
        Route::get('/health', HealthController::class)->name('api.v1.health');
        Route::get('/world/config', WorldConfigController::class)->name('api.v1.world.config');

        // Letters You Needed
        Route::prefix('letters')->group(function (): void {
            Route::get('/categories', [LetterController::class, 'categories'])->name('api.v1.letters.categories');
            Route::get('/random', [LetterController::class, 'random'])->name('api.v1.letters.random');
            Route::get('/{publicId}', [LetterController::class, 'show'])->name('api.v1.letters.show');
        });

        // New Year's Observatory (Authoritative Asia/Manila time & resolutions)
        Route::prefix('celebrations')->group(function (): void {
            Route::get('/time', [CelebrationController::class, 'time'])->name('api.v1.celebrations.time');
            Route::get('/resolutions', [CelebrationController::class, 'resolutions'])->name('api.v1.celebrations.resolutions.index');
            Route::post('/resolutions', [CelebrationController::class, 'storeResolution'])
                ->middleware('throttle:5,1,resolutions_submit')
                ->name('api.v1.celebrations.resolutions.store');
        });

        // Mystery Gift Workshop
        Route::prefix('gifts')->group(function (): void {
            Route::get('/categories', [GiftController::class, 'categories'])->name('api.v1.gifts.categories');
            Route::post('/draw', [GiftController::class, 'draw'])
                ->middleware('throttle:30,1,gifts_draw')
                ->name('api.v1.gifts.draw');
        });

        // The Wishing Garden
        Route::prefix('wishes')->group(function (): void {
            Route::get('/', [WishController::class, 'index'])->name('api.v1.wishes.index');
            Route::post('/', [WishController::class, 'store'])
                ->middleware('throttle:5,1,wishes_submit')
                ->name('api.v1.wishes.store');
            Route::get('/private/{publicId}', [WishController::class, 'showPrivate'])
                ->middleware('throttle:20,1,wishes_private')
                ->name('api.v1.wishes.private');
        });

        // Kindness Square
        Route::prefix('kindness')->group(function (): void {
            Route::get('/', [KindnessController::class, 'index'])->name('api.v1.kindness.index');
            Route::post('/', [KindnessController::class, 'store'])
                ->middleware('throttle:5,1,kindness_submit')
                ->name('api.v1.kindness.store');
        });

        // Abuse / Moderation Reporting
        Route::post('/reports', [ReportController::class, 'store'])
            ->middleware('throttle:10,1,reports_submit')
            ->name('api.v1.reports.store');

        // Memory Lane & Time Capsules
        Route::prefix('memories')->group(function (): void {
            Route::get('/', [MemoryController::class, 'index'])->name('api.v1.memories.index');
            Route::post('/', [MemoryController::class, 'store'])
                ->middleware('throttle:3,1,memories_submit')
                ->name('api.v1.memories.store');
            Route::get('/private/{publicId}', [MemoryController::class, 'showPrivate'])
                ->middleware('throttle:20,1,memories_private')
                ->name('api.v1.memories.private');
        });

        // Authorized Non-Executable Media Streaming
        Route::get('/media/{publicId}', [MemoryController::class, 'media'])->name('api.v1.media.show');
    });
