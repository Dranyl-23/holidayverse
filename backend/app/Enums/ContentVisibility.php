<?php

declare(strict_types=1);

namespace App\Enums;

enum ContentVisibility: string
{
    case Private = 'private';
    case Public = 'public';
}
