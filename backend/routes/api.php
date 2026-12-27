<?php

declare(strict_types=1);

use App\Http\Controllers\Api\V1\Admin\AdminAuthController;
use App\Http\Controllers\Api\V1\Admin\AdminDashboardController;
use App\Http\Controllers\Api\V1\Admin\AdminGiftController;
use App\Http\Controllers\Api\V1\Admin\AdminLetterController;
use App\Http\Controllers\Api\V1\Admin\AdminModerationController;
use App\Http\Controllers\Api\V1\Admin\AdminSystemController;
use App\Http\Controllers\Api\V1\CabinLoungeController;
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
            Route::post('/', [LetterController::class, 'store'])
                ->middleware('throttle:5,1,letters_submit')
                ->name('api.v1.letters.store');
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
            Route::post('/{publicId}/warmth', [WishController::class, 'warmth'])
                ->middleware('throttle:30,1,warmth_react')
                ->name('api.v1.wishes.warmth');
        });

        // Kindness Square
        Route::prefix('kindness')->group(function (): void {
            Route::get('/', [KindnessController::class, 'index'])->name('api.v1.kindness.index');
            Route::post('/', [KindnessController::class, 'store'])
                ->middleware('throttle:5,1,kindness_submit')
                ->name('api.v1.kindness.store');
            Route::post('/{publicId}/warmth', [KindnessController::class, 'warmth'])
                ->middleware('throttle:30,1,warmth_react')
                ->name('api.v1.kindness.warmth');
        });

        // Cozy Cabin Live Hangout Lounge
        Route::prefix('cabin')->group(function (): void {
            Route::get('/lounge', [CabinLoungeController::class, 'index'])->name('api.v1.cabin.lounge');
            Route::post('/heartbeat', [CabinLoungeController::class, 'heartbeat'])
                ->middleware('throttle:30,1,cabin_heartbeat')
                ->name('api.v1.cabin.heartbeat');
            Route::post('/leave', [CabinLoungeController::class, 'leave'])->name('api.v1.cabin.leave');
            Route::post('/messages', [CabinLoungeController::class, 'storeMessage'])
                ->middleware('throttle:15,1,cabin_messages')
                ->name('api.v1.cabin.messages.store');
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

        // Protected Admin CMS (Sanctum SPA cookie session + CSRF + RBAC Policies)
        Route::prefix('admin')->group(function (): void {
            Route::post('/login', [AdminAuthController::class, 'login'])
                ->middleware('throttle:10,1,admin_login')
                ->name('api.v1.admin.login');

            Route::middleware('auth:sanctum')->group(function (): void {
                Route::post('/logout', [AdminAuthController::class, 'logout'])->name('api.v1.admin.logout');
                Route::get('/me', [AdminAuthController::class, 'me'])->name('api.v1.admin.me');
                Route::get('/dashboard', [AdminDashboardController::class, 'index'])->name('api.v1.admin.dashboard');

                // Letters Editorial CMS (editor, super_admin)
                Route::get('/letters', [AdminLetterController::class, 'index'])->name('api.v1.admin.letters.index');
                Route::post('/letters', [AdminLetterController::class, 'store'])->name('api.v1.admin.letters.store');
                Route::put('/letters/{publicId}', [AdminLetterController::class, 'update'])->name('api.v1.admin.letters.update');
                Route::post('/letters/{publicId}/transition', [AdminLetterController::class, 'transition'])->name('api.v1.admin.letters.transition');

                // Mystery Gifts CMS (editor, super_admin)
                Route::get('/gifts', [AdminGiftController::class, 'index'])->name('api.v1.admin.gifts.index');
                Route::post('/gifts', [AdminGiftController::class, 'store'])->name('api.v1.admin.gifts.store');
                Route::put('/gifts/{publicId}', [AdminGiftController::class, 'update'])->name('api.v1.admin.gifts.update');
                Route::delete('/gifts/{publicId}', [AdminGiftController::class, 'destroy'])->name('api.v1.admin.gifts.destroy');

                // Unified Moderation Queue & Abuse Reports (moderator, super_admin)
                Route::get('/moderation/queue', [AdminModerationController::class, 'queue'])->name('api.v1.admin.moderation.queue');
                Route::post('/moderation/decide', [AdminModerationController::class, 'decide'])->name('api.v1.admin.moderation.decide');
                Route::post('/reports/{reportId}/resolve', [AdminModerationController::class, 'resolveReport'])
                    ->whereNumber('reportId')
                    ->name('api.v1.admin.reports.resolve');

                // System World Settings & Immutable Audit Logs (super_admin only)
                Route::get('/world/settings', [AdminSystemController::class, 'getSettings'])->name('api.v1.admin.world.settings.show');
                Route::put('/world/settings', [AdminSystemController::class, 'updateSettings'])->name('api.v1.admin.world.settings.update');
                Route::get('/audit-logs', [AdminSystemController::class, 'auditLogs'])->name('api.v1.admin.audit_logs.index');
            });
        });
    });
