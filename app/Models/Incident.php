<?php

namespace App\Models;

use App\Enums\IncidentStatus;
use App\Enums\Severity;
use App\Enums\Symptom;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property IncidentStatus $status
 * @property Severity $severity
 * @property Symptom $symptom
 * @property Carbon $first_reported_at
 * @property ?Carbon $verified_at
 * @property ?Carbon $closed_at
 * @property ?Carbon $accepted_at
 */
class Incident extends Model
{
    use VisibleToUser;

    protected $fillable = [
        'ref', 'machine_id', 'hospital_id', 'status', 'severity', 'symptom', 'assigned_to', 'first_reported_at', 'accepted_at',
        'repaired_at', 'verified_at', 'closed_at', 'rejected_reason', 'escalated_manager_at', 'escalated_agency_at', 'version',
    ];

    protected function casts(): array
    {
        return [
            'status' => IncidentStatus::class,
            'severity' => Severity::class,
            'symptom' => Symptom::class,
            'first_reported_at' => 'datetime',
            'accepted_at' => 'datetime',
            'repaired_at' => 'datetime',
            'verified_at' => 'datetime',
            'closed_at' => 'datetime',
            'escalated_manager_at' => 'datetime',
            'escalated_agency_at' => 'datetime',
        ];
    }

    /** @param Builder<static> $query */
    #[Scope]
    protected function open(Builder $query): void
    {
        $query->whereNotIn($this->qualifyColumn('status'), IncidentStatus::CLOSED);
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

    /** @return BelongsTo<User, $this> */
    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    /** @return HasMany<Report, $this> */
    public function reports(): HasMany
    {
        return $this->hasMany(Report::class);
    }

    /** @return HasMany<Journal, $this> */
    public function journal(): HasMany
    {
        return $this->hasMany(Journal::class);
    }

    /** @return HasMany<Photo, $this> */
    public function photos(): HasMany
    {
        return $this->hasMany(Photo::class);
    }

    /** @return HasMany<IncidentPart, $this> */
    public function parts(): HasMany
    {
        return $this->hasMany(IncidentPart::class);
    }

    /** @return HasMany<Conflict, $this> */
    public function conflicts(): HasMany
    {
        return $this->hasMany(Conflict::class);
    }

    /** @return HasMany<Alert, $this> */
    public function alerts(): HasMany
    {
        return $this->hasMany(Alert::class);
    }
}
