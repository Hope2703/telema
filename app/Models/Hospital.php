<?php

namespace App\Models;

use App\Services\Settings;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property ?Carbon $last_update_at
 * @property float $lat
 * @property float $lng
 */
class Hospital extends Model
{
    protected $fillable = ['name', 'province_code', 'city', 'commune', 'lat', 'lng', 'phone', 'last_update_at'];

    protected function casts(): array
    {
        return ['last_update_at' => 'datetime', 'lat' => 'float', 'lng' => 'float'];
    }

    /** @return HasMany<Machine, $this> */
    public function machines(): HasMany
    {
        return $this->hasMany(Machine::class);
    }

    /** @return HasMany<User, $this> */
    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function isStale(): bool
    {
        return $this->last_update_at === null
            || $this->last_update_at->lt(now()->subDays((int) Settings::get('stale_after_days')));
    }

    /** Distance à vol d'oiseau en kilomètres (formule de haversine). */
    public function distanceTo(self $other): float
    {
        $rad = M_PI / 180;
        $a = sin(($other->lat - $this->lat) * $rad / 2) ** 2
            + cos($this->lat * $rad) * cos($other->lat * $rad) * sin(($other->lng - $this->lng) * $rad / 2) ** 2;

        return 2 * 6371 * asin(min(1, sqrt($a)));
    }
}
