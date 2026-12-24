<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditLogService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

class AdminAuthController extends Controller
{
    public function __construct(
        private readonly AuditLogService $auditLogService,
    ) {}

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'email', 'max:160'],
            'password' => ['required', 'string', 'min:8', 'max:128'],
        ]);

        $email = Str::lower(trim((string) $validated['email']));
        $throttleKey = 'admin-login:'.sha1($email.'|'.$request->ip());

        if (RateLimiter::tooManyAttempts($throttleKey, 5)) {
            $seconds = RateLimiter::availableIn($throttleKey);

            return ApiResponse::error(
                'RATE_LIMITED',
                "Too many sign-in attempts. Please wait {$seconds} seconds before trying again.",
                429,
            );
        }

        if (! Auth::guard('web')->attempt([
            'email' => $email,
            'password' => (string) $validated['password'],
        ])) {
            RateLimiter::hit($throttleKey, 60);

            return ApiResponse::error(
                'INVALID_CREDENTIALS',
                'The email or password you entered is incorrect.',
                401,
            );
        }

        /** @var User|null $user */
        $user = Auth::guard('web')->user();
        if (! $user || ! $user->is_active) {
            Auth::guard('web')->logout();
            if ($request->hasSession()) {
                $request->session()->invalidate();
                $request->session()->regenerateToken();
            }

            return ApiResponse::error(
                'ACCOUNT_DISABLED',
                'This administrator account is currently disabled.',
                403,
            );
        }

        RateLimiter::clear($throttleKey);

        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        $user->forceFill(['last_login_at' => now()])->save();

        $this->auditLogService->record(
            actor: $user,
            action: 'admin.login',
            targetType: 'user',
            targetPublicId: $user->public_id,
            request: $request,
        );

        return ApiResponse::success([
            'user' => $user->toAdminProfile(),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        Gate::authorize('access-admin');

        /** @var User $user */
        $user = $request->user();

        return ApiResponse::success([
            'user' => $user->toAdminProfile(),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        /** @var User|null $user */
        $user = $request->user();
        if ($user) {
            $this->auditLogService->record(
                actor: $user,
                action: 'admin.logout',
                targetType: 'user',
                targetPublicId: $user->public_id,
                request: $request,
            );
        }

        Auth::guard('web')->logout();
        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return ApiResponse::success([
            'logged_out' => true,
        ]);
    }
}
