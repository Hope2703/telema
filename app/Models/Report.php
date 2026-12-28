<?php

namespace App\Models;

use App\Enums\Severity;
use App\Enums\Symptom;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property Severity $severity
 * @property Symptom $symptom
 * @property Carbon $reported_at
 */
class Report extends Model
{
    public $timestamps = false;

    protected $fillable = ['client_uuid', 'incident_id', 'device_id', 'severity', 'symptom', 'comment', 'photo_id', 'locale', 'reported_at', 'received_at'];

    protected function casts(): array
    {
        return ['severity' => Severity::class, 'symptom' => Symptom::class, 'reported_at' => 'datetime', 'received_at' => 'datetime'];
    }

    /** @return BelongsTo<Incident, $this> */
    public function incident(): BelongsTo
    {
        return $this->belongsTo(Incident::class);
    }
}
