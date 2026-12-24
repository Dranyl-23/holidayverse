<?php

declare(strict_types=1);

namespace App\Providers;

use App\Models\Gift;
use App\Models\Letter;
use App\Models\User;
use App\Policies\GiftPolicy;
use App\Policies\LetterPolicy;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Prevent N+1 queries outside production
        Model::preventLazyLoading(! $this->app->isProduction());

        Gate::policy(Letter::class, LetterPolicy::class);
        Gate::policy(Gift::class, GiftPolicy::class);

        // Deny-by-default RBAC gates for administrative domains
        Gate::define('access-admin', fn (User $user): bool => (bool) $user->is_active);
        Gate::define('manage-editorial', fn (User $user): bool => $user->canManageEditorial());
        Gate::define('moderate-ugc', fn (User $user): bool => $user->canModerateUgc());
        Gate::define('manage-world-settings', fn (User $user): bool => $user->canManageSystem());
        Gate::define('view-audit-logs', fn (User $user): bool => $user->canManageSystem());
        Gate::define('manage-admins', fn (User $user): bool => $user->canManageSystem());
    }
}
