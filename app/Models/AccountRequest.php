<?php

namespace App\Models;

use App\Enums\Role;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Notifications\Notifiable;

/**
 * @property Role $role
 * @property string $email
 * @property string $name
 */
class AccountRequest extends Model
{
    use Notifiable;

    protected $fillable = ['name', 'email', 'phone', 'role', 'hospital_id', 'hospital_name', 'message', 'reason', 'status', 'decided_by', 'decided_at'];

    /** Laravel écrit à cette adresse, même si la personne n'a pas de compte. */
    public function routeNotificationForMail(): string
    {
        return $this->email;
    }

    protected function casts(): array
    {
        return ['role' => Role::class, 'decided_at' => 'datetime'];
    }

    /** @return BelongsTo<Hospital, $this> */
    public function hospital(): BelongsTo
    {
        return $this->belongsTo(Hospital::class);
    }
}
