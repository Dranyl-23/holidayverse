<?php

declare(strict_types=1);

namespace App\Enums;

enum AdminRole: string
{
    case SuperAdmin = 'super_admin';
    case Moderator = 'moderator';
    case Editor = 'editor';

    public function canManageEditorial(): bool
    {
        return $this === self::SuperAdmin || $this === self::Editor;
    }

    public function canModerateUgc(): bool
    {
        return $this === self::SuperAdmin || $this === self::Moderator;
    }

    public function canManageSystem(): bool
    {
        return $this === self::SuperAdmin;
    }
}
