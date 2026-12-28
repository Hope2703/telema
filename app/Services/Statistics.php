<?php

namespace App\Services;

use App\Enums\MachineStatus;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Définitions uniques des chiffres. Les mêmes phrases sont affichées dans l'interface. */
class Statistics
{
    public const DEFINITIONS = [
        'standing' => 'Machines qui rendent service : « en service » ou « marche mal ». Les machines réformées ne comptent pas.',
        'down' => 'Machines à l\'arrêt, signalées et pas encore vérifiées.',
        'vital_open' => 'Pannes ouvertes, à l\'arrêt, sur un type vital : couveuse, concentrateur d\'oxygène, moniteur ou groupe électrogène.',
        'recovery' => 'Délai de remise en service : de la première alerte à la vérification par le responsable. On affiche la valeur du milieu (médiane) des 90 derniers jours.',
        'availability' => 'Disponibilité : temps en service ÷ temps total observé, hors machines réformées. Une machine qui « marche mal » compte comme en service.',
    ];

    /**
     * Disponibilité de 0 à 1 par hôpital, ou null si l'échantillon est trop petit.
     *
     * @param  list<int>|null  $hospitalIds
     * @return array<int, array{rate: ?float, machine_days: float}>
     */
    public function availabilityByHospital(Carbon $from, Carbon $to, ?array $hospitalIds = null, ?string $type = null): array
    {
        return $this->seconds($from, $to)
            ->when($hospitalIds !== null, fn ($q) => $q->whereIn('m.hospital_id', $hospitalIds))
            ->when($type, fn ($q) => $q->where('m.type', $type))
            ->groupBy('m.hospital_id')->addSelect('m.hospital_id')->get()
            ->mapWithKeys(fn (object $r) => [(int) $r->hospital_id => $this->rate($r)])->all();
    }

    /** @return array{rate: ?float, machine_days: float} */
    public function availabilityOfMachine(int $machineId, Carbon $from, Carbon $to): array
    {
        return $this->rate($this->seconds($from, $to)->where('m.id', $machineId)->first());
    }

    private function seconds(Carbon $from, Carbon $to): Builder
    {
        $span = 'extract(epoch from least(coalesce(s.ended_at, ?::timestamptz), ?::timestamptz) - greatest(s.started_at, ?::timestamptz))';
        $dates = [$to->toIso8601String(), $to->toIso8601String(), $from->toIso8601String()];
        $up = "'".implode("','", MachineStatus::STANDING)."'";

        return DB::table('machine_states as s')->join('machines as m', 'm.id', '=', 's.machine_id')
            ->where('s.status', '!=', MachineStatus::Retired->value)
            ->where('s.started_at', '<', $to)
            ->where(fn ($q) => $q->whereNull('s.ended_at')->orWhere('s.ended_at', '>', $from))
            ->selectRaw("coalesce(sum({$span}) filter (where s.status in ({$up})), 0) as up", $dates)
            ->selectRaw("coalesce(sum({$span}), 0) as total", $dates);
    }

    /** @return array{rate: ?float, machine_days: float} */
    private function rate(?object $row): array
    {
        $days = $row ? (float) $row->total / 86400 : 0.0;

        return [
            'rate' => $row && $days >= config('telema.min_machine_days') ? round((float) $row->up / (float) $row->total, 4) : null,
            'machine_days' => round($days, 1),
        ];
    }

    /**
     * Délai médian en heures, ou null sous le seuil.
     *
     * @param  list<int>|null  $hospitalIds
     * @return array{hours: ?float, count: int}
     */
    public function medianRecovery(Carbon $from, Carbon $to, ?array $hospitalIds = null, ?string $type = null): array
    {
        $row = DB::table('incidents as i')->join('machines as m', 'm.id', '=', 'i.machine_id')
            ->where('i.status', 'verified')->whereBetween('i.verified_at', [$from, $to])
            ->when($hospitalIds !== null, fn ($q) => $q->whereIn('i.hospital_id', $hospitalIds))
            ->when($type, fn ($q) => $q->where('m.type', $type))
            ->selectRaw('count(*) as n, percentile_cont(0.5) within group (order by extract(epoch from i.verified_at - i.first_reported_at)) as median')
            ->first();
        $count = (int) ($row->n ?? 0);

        return ['hours' => $count >= config('telema.min_recoveries') ? round((float) $row->median / 3600, 1) : null, 'count' => $count];
    }
}
