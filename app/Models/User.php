<?php

namespace App\Models;

use App\Enums\Role;
use App\Services\DemoWorld;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

/** @property Role $role */
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    use HasApiTokens, Notifiable;

    protected $fillable = ['name', 'email', 'password', 'role', 'hospital_id', 'phone', 'is_active', 'notify_email', 'notify_sms'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => Role::class,
            'is_active' => 'boolean',
            'notify_email' => 'boolean',
            'notify_sms' => 'boolean',
            'guide_seen_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Hospital, $this> */
    public function hospital(): BelongsTo
    {
        return $this->belongsTo(Hospital::class);
    }

    /** @return HasMany<Incident, $this> */
    public function assigned(): HasMany
    {
        return $this->hasMany(Incident::class, 'assigned_to');
    }

    public function seesAllHospitals(): bool
    {
        return $this->role->isNational();
    }

    public function isAdmin(): bool
    {
        return $this->role === Role::Admin;
    }

    /** Compte de test : il n'existe que pendant la démonstration. */
    public function isDemo(): bool
    {
        return str_ends_with($this->email, DemoWorld::EMAIL_DOMAIN);
    }

    /** Le mot de passe des comptes de test est public. Ils sont fermés hors démonstration ; en ligne, l'administrateur l'est aussi. */
    public static function demoIsClosed(string $email): bool
    {
        return str_ends_with($email, DemoWorld::EMAIL_DOMAIN)
            && (! config('telema.demo_mode') || (config('telema.showcase') && $email === DemoWorld::ADMIN));
    }

    public function needsGuide(): bool
    {
        return $this->isDemo() ? ! session('guide_seen') : $this->getAttribute('guide_seen_at') === null;
    }

    public function isManager(): bool
    {
        return $this->role === Role::Manager;
    }

    public function isTechnician(): bool
    {
        return $this->role === Role::Technician;
    }

    /** L'agence voit tout ; les autres, leur hôpital seulement. */
    public function canSeeHospital(?int $hospitalId): bool
    {
        return $this->seesAllHospitals() || ($hospitalId !== null && $this->hospital_id === $hospitalId);
    }

    public function homePath(): string
    {
        return match ($this->role) {
            Role::Technician => '/terrain',
            Role::Manager => '/hopital',
            Role::Agency => '/national',
            Role::Admin => '/comptes',
        };
    }
}
