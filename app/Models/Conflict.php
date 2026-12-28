<?php

namespace App\Models;

use App\Enums\IncidentStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property IncidentStatus $submitted_status
 * @property IncidentStatus $current_status
 * @property Carbon $happened_at
 */
class Conflict extends Model
{
    use VisibleToUser;

    protected $fillable = ['incident_id', 'hospital_id', 'user_id', 'submitted_status', 'current_status', 'note', 'client_uuid', 'happened_at', 'resolution', 'resolved_by', 'resolved_at'];

    protected function casts(): array
    {
        return ['submitted_status' => IncidentStatus::class, 'current_status' => IncidentStatus::class, 'happened_at' => 'datetime', 'resolved_at' => 'datetime'];
    }

    /** @return BelongsTo<Incident, $this> */
    public function incident(): BelongsTo
    {
        return $this->belongsTo(Incident::class);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
