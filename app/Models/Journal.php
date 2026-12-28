<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property ?array<string, mixed> $data
 * @property Carbon $happened_at
 */
class Journal extends Model
{
    use VisibleToUser;

    protected $table = 'journal';

    public $timestamps = false;

    protected $fillable = ['hospital_id', 'machine_id', 'incident_id', 'user_id', 'actor', 'type', 'from_status', 'to_status', 'data', 'client_uuid', 'happened_at', 'recorded_at'];

    protected function casts(): array
    {
        return ['data' => 'array', 'happened_at' => 'datetime', 'recorded_at' => 'datetime'];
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
