<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Letter;
use App\Models\User;

class LetterPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->canManageEditorial();
    }

    public function create(User $user): bool
    {
        return $user->canManageEditorial();
    }

    public function update(User $user, Letter $letter): bool
    {
        return $user->canManageEditorial();
    }

    public function transition(User $user, Letter $letter): bool
    {
        return $user->canManageEditorial();
    }
}
