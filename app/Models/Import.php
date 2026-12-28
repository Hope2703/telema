<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property list<array<string, mixed>> $rows
 * @property list<array<string, mixed>> $errors
 */
class Import extends Model
{
    use HasUuids, VisibleToUser;

    public $timestamps = false;

    protected $fillable = ['id', 'hospital_id', 'user_id', 'filename', 'rows', 'errors', 'confirmed_at', 'created_at'];

    protected function casts(): array
    {
        return ['rows' => 'array', 'errors' => 'array', 'confirmed_at' => 'datetime', 'created_at' => 'datetime'];
    }

    /** @return BelongsTo<Hospital, $this> */
    public function hospital(): BelongsTo
    {
        return $this->belongsTo(Hospital::class);
    }
}
