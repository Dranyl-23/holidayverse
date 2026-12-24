<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\AdminRole;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /** @var list<string> */
    protected $fillable = [
        'public_id',
        'name',
        'email',
        'password',
        'role',
        'is_active',
        'last_login_at',
    ];

    /** @var list<string> */
    protected $hidden = [
        'id',
        'password',
        'remember_token',
    ];

    protected static function booted(): void
    {
        static::creating(function (self $user): void {
            if (! $user->public_id) {
                $user->public_id = (string) Str::ulid();
            }
            if (! $user->role) {
                $user->role = AdminRole::Editor;
            }
        });
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
            'role' => AdminRole::class,
            'is_active' => 'boolean',
        ];
    }

    public function canManageEditorial(): bool
    {
        return $this->is_active && $this->role instanceof AdminRole && $this->role->canManageEditorial();
    }

    public function canModerateUgc(): bool
    {
        return $this->is_active && $this->role instanceof AdminRole && $this->role->canModerateUgc();
    }

    public function canManageSystem(): bool
    {
        return $this->is_active && $this->role instanceof AdminRole && $this->role->canManageSystem();
    }

    /**
     * Safe external admin profile without exposing sequential IDs or password hashes.
     *
     * @return array<string, mixed>
     */
    public function toAdminProfile(): array
    {
        return [
            'public_id' => $this->public_id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role instanceof AdminRole ? $this->role->value : (string) $this->role,
            'is_active' => (bool) $this->is_active,
            'last_login_at' => $this->last_login_at?->toIso8601String(),
            'permissions' => [
                'editorial' => $this->canManageEditorial(),
                'moderation' => $this->canModerateUgc(),
                'system' => $this->canManageSystem(),
            ],
        ];
    }
}
