<?php

namespace App\Models;

use App\Enums\IncidentStatus;
use App\Enums\MachineStatus;
use App\Enums\MachineType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * @property MachineType $type
 * @property MachineStatus $status
 * @property ?Carbon $next_maintenance_on
 * @property ?Carbon $commissioned_on
 * @property ?Carbon $retired_at
 */
class Machine extends Model
{
    use VisibleToUser;

    protected $fillable = [
        'hospital_id', 'type', 'name', 'brand', 'model', 'serial', 'service', 'token', 'short_code', 'status', 'under_watch',
        'commissioned_on', 'retired_at', 'retired_reason', 'maintenance_every_days', 'next_maintenance_on', 'maintenance_reminded_for',
    ];

    // Le jeton ouvre la page de signalement : jamais dans une sortie automatique.
    protected $hidden = ['token'];

    protected function casts(): array
    {
        return [
            'type' => MachineType::class,
            'status' => MachineStatus::class,
            'under_watch' => 'boolean',
            'commissioned_on' => 'date',
            'retired_at' => 'datetime',
            'next_maintenance_on' => 'date',
            'maintenance_reminded_for' => 'date',
        ];
    }

    /** Sans 0/O, 1/I/L ni U/V : lisible sur une étiquette abîmée. */
    public const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTWXYZ';

    public static function randomCode(int $length): string
    {
        $code = '';
        for ($i = 0; $i < $length; $i++) {
            $code .= self::CODE_ALPHABET[random_int(0, strlen(self::CODE_ALPHABET) - 1)];
        }

        return $code;
    }

    /** @return BelongsTo<Hospital, $this> */
    public function hospital(): BelongsTo
    {
        return $this->belongsTo(Hospital::class);
    }

    /** @return HasMany<Incident, $this> */
    public function incidents(): HasMany
    {
        return $this->hasMany(Incident::class);
    }

    /** @return HasOne<Incident, $this> */
    public function openIncident(): HasOne
    {
        return $this->hasOne(Incident::class)->whereNotIn('status', IncidentStatus::CLOSED);
    }

    /** @return HasMany<MachineState, $this> */
    public function states(): HasMany
    {
        return $this->hasMany(MachineState::class);
    }

    /** @return HasMany<Maintenance, $this> */
    public function maintenances(): HasMany
    {
        return $this->hasMany(Maintenance::class);
    }

    public function reportUrl(): string
    {
        return rtrim((string) config('app.url'), '/').'/m/'.$this->token;
    }
}
