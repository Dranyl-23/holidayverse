<?php

declare(strict_types=1);

use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\WorldConfigController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')
    ->middleware('throttle:60,1')
    ->group(function (): void {
        Route::get('/health', HealthController::class)->name('api.v1.health');
        Route::get('/world/config', WorldConfigController::class)->name('api.v1.world.config');
    });
