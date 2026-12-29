<?php

namespace App\Models;

use App\Enums\Role;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** @property Role $role */
class AccountRequest extends Model
{
    protected $fillable = ['name', 'email', 'phone', 'role', 'hospital_id', 'hospital_name', 'message', 'status', 'decided_by', 'decided_at'];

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
