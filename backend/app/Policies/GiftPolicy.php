<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Gift;
use App\Models\User;

class GiftPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->canManageEditorial();
    }

    public function create(User $user): bool
    {
        return $user->canManageEditorial();
    }

    public function update(User $user, Gift $gift): bool
    {
        return $user->canManageEditorial();
    }

    public function delete(User $user, Gift $gift): bool
    {
        return $user->canManageEditorial();
    }
}
