<?php

namespace App\Models;

use App\Enums\AlertType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property AlertType $type
 * @property array<string, mixed> $facts
 * @property Carbon $created_at
 * @property ?\Illuminate\Support\Carbon $resolved_at
 */
class Alert extends Model
{
    use VisibleToUser;

    public $timestamps = false;

    protected $fillable = ['type', 'level', 'hospital_id', 'machine_id', 'incident_id', 'message', 'facts', 'dedupe_key', 'created_at', 'resolved_at'];

    protected function casts(): array
    {
        return ['type' => AlertType::class, 'facts' => 'array', 'created_at' => 'datetime', 'resolved_at' => 'datetime'];
    }

    /** @return BelongsTo<Machine, $this> */
    public function machine(): BelongsTo
    {
        return $this->belongsTo(Machine::class);
    }

    /** @return BelongsTo<Hospital, $this> */
    public function hospital(): BelongsTo
    {
        return $this->belongsTo(Hospital::class);
    }

    /** @return BelongsTo<Incident, $this> */
    public function incident(): BelongsTo
    {
        return $this->belongsTo(Incident::class);
    }
}
