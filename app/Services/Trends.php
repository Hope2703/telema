<?php

namespace App\Services;

use App\Enums\MachineStatus;
use App\Enums\MachineType;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Ce qui change avec le temps, prêt à dessiner. Tout vient de l'histoire réelle des états et des pannes. */
class Trends
{
    /**
     * @param  list<int>|null  $hospitals  null = tous
     * @return array{days: list<array{date: string, standing: int, total: int}>, weeks: list<array{from: string, opened: int, closed: int}>, types: list<array{type: string, label: string, down: int, total: int}>}
     */
    public function build(?array $hospitals, ?string $type = null, int $days = 30): array
    {
        return ['days' => $this->standing($hospitals, $type, $days), 'weeks' => $this->flow($hospitals, $type), 'types' => $this->types($hospitals, $type)];
    }

    /**
     * Machines debout à la fin de chaque jour ; aujourd'hui, à l'instant.
     *
     * @param  list<int>|null  $hospitals
     * @return list<array{date: string, standing: int, total: int}>
     */
    private function standing(?array $hospitals, ?string $type, int $days): array
    {
        $up = "'".implode("','", MachineStatus::STANDING)."'";
        $points = DB::query()->selectRaw("least(date_trunc('day', ?::timestamptz at time zone ?) at time zone ? + (n + 1) * interval '1 day' - interval '1 second', ?::timestamptz) as at", [
            now()->subDays($days - 1)->toIso8601String(), self::zone(), self::zone(), now()->toIso8601String(),
        ])->fromRaw('generate_series(0, ?) as n', [$days - 1]);

        return array_values(DB::query()->fromSub($points, 'd')
            ->leftJoinSub($this->states($hospitals, $type), 's', fn ($j) => $j->on('s.started_at', '<=', 'd.at')->where(fn ($q) => $q->whereNull('s.ended_at')->orWhereColumn('s.ended_at', '>', 'd.at')))
            ->groupBy('d.at')->orderBy('d.at')
            ->selectRaw("to_char(d.at at time zone ?, 'YYYY-MM-DD') as date, count(*) filter (where s.status in ({$up})) as standing, count(*) filter (where s.status is not null and s.status <> 'retired') as total", [self::zone()])
            ->get()->map(fn (object $r) => ['date' => $r->date, 'standing' => (int) $r->standing, 'total' => (int) $r->total])->all());
    }

    /**
     * @param  list<int>|null  $hospitals
     */
    private function states(?array $hospitals, ?string $type): Builder
    {
        return DB::table('machine_states as ms')->join('machines as m', 'm.id', '=', 'ms.machine_id')
            ->when($hospitals !== null, fn ($q) => $q->whereIn('m.hospital_id', $hospitals))->when($type, fn ($q) => $q->where('m.type', $type))
            ->select('ms.status', 'ms.started_at', 'ms.ended_at');
    }

    /**
     * Pannes signalées et remises en service, par tranche de sept jours, la dernière finissant maintenant.
     *
     * @param  list<int>|null  $hospitals
     * @return list<array{from: string, opened: int, closed: int}>
     */
    private function flow(?array $hospitals, ?string $type, int $weeks = 12): array
    {
        $start = now()->subWeeks($weeks);
        $count = fn (string $column) => DB::table('incidents as i')->join('machines as m', 'm.id', '=', 'i.machine_id')
            ->when($hospitals !== null, fn ($q) => $q->whereIn('i.hospital_id', $hospitals))->when($type, fn ($q) => $q->where('m.type', $type))
            ->where('i.status', '!=', 'rejected')->where("i.{$column}", '>', $start)->where("i.{$column}", '<=', now())
            ->selectRaw("least(?, floor(extract(epoch from i.{$column} - ?::timestamptz) / 604800))::int as week, count(*) as n", [$weeks - 1, $start->toIso8601String()])
            ->groupBy('week')->pluck('n', 'week');
        [$opened, $closed] = [$count('first_reported_at'), $count('verified_at')];

        return array_map(fn (int $w) => ['from' => $start->copy()->addWeeks($w)->toDateString(), 'opened' => (int) ($opened[$w] ?? 0), 'closed' => (int) ($closed[$w] ?? 0)], range(0, $weeks - 1));
    }

    /**
     * Pour chaque type : combien sont en panne, sur combien.
     *
     * @param  list<int>|null  $hospitals
     * @return list<array{type: string, label: string, down: int, total: int}>
     */
    private function types(?array $hospitals, ?string $type): array
    {
        return array_values(DB::table('machines')->where('status', '!=', MachineStatus::Retired->value)
            ->when($hospitals !== null, fn ($q) => $q->whereIn('hospital_id', $hospitals))->when($type, fn ($q) => $q->where('type', $type))
            ->groupBy('type')->selectRaw("type, count(*) as total, count(*) filter (where status = 'down') as down")->orderByRaw('down desc, total desc, type')->get()
            ->map(fn (object $r) => ['type' => $r->type, 'label' => MachineType::from($r->type)->label(), 'down' => (int) $r->down, 'total' => (int) $r->total])->all());
    }

    /**
     * La vie d'une machine en bandes de couleur.
     *
     * @return array{from: string, to: string, bands: list<array{status: string, from: string, to: string}>}
     */
    public function lifeline(int $machine, int $months = 6): array
    {
        [$from, $to] = [now()->subMonths($months), now()];
        $rows = DB::table('machine_states')->where('machine_id', $machine)->where(fn ($q) => $q->whereNull('ended_at')->orWhere('ended_at', '>', $from))->orderBy('started_at')->get();

        return ['from' => $from->toIso8601String(), 'to' => $to->toIso8601String(), 'bands' => array_values($rows->map(fn (object $s) => [
            'status' => $s->status,
            'from' => Carbon::parse($s->started_at)->max($from)->toIso8601String(),
            'to' => ($s->ended_at ? Carbon::parse($s->ended_at) : $to)->toIso8601String(),
        ])->all())];
    }

    private static function zone(): string
    {
        return 'Africa/Kinshasa';
    }
}
