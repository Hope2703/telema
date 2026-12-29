<?php

namespace App\Services;

use App\Enums\IncidentStatus;
use App\Enums\MachineStatus;
use App\Models\Hospital;
use App\Models\Incident;
use App\Models\User;
use Illuminate\Support\Carbon;

class MonthlyReport
{
    public function __construct(private readonly Statistics $statistics) {}

    /** @return array<string, mixed> */
    public function build(Carbon $month, User $user): array
    {
        [$from, $to] = $this->bounds($month);
        $ids = $user->seesAllHospitals() ? null : [$user->hospital_id ?? -1];
        $availability = $this->statistics->availabilityByHospital($from, $to, $ids);

        $incidents = Incident::query()->visibleTo($user)->with('machine:id,type')->where('status', '!=', IncidentStatus::Rejected)
            ->whereBetween('first_reported_at', [$from, $to])->get();
        $rows = Hospital::query()->when($ids, fn ($q) => $q->whereIn('id', $ids))->withCount(['machines' => fn ($q) => $q->where('status', '!=', MachineStatus::Retired)])
            ->orderBy('name')->get()->map(fn (Hospital $h) => [
                'id' => $h->id, 'name' => $h->name, 'city' => $h->city, 'machines' => $h->getAttribute('machines_count'),
                'incidents' => $incidents->where('hospital_id', $h->id)->count(),
                'vital' => $incidents->where('hospital_id', $h->id)->filter(fn (Incident $i) => $i->machine->type->isVital())->count(),
                'availability' => $availability[$h->id]['rate'] ?? null,
                'recovery' => $this->statistics->medianRecovery($from, $to, [$h->id])['hours'],
            ])->all();

        return [
            'scope' => $user->seesAllHospitals() ? 'Tous les hôpitaux' : $user->hospital?->name,
            'incidents' => $incidents->count(),
            'closed' => Incident::query()->visibleTo($user)->where('status', IncidentStatus::Verified)->whereBetween('verified_at', [$from, $to])->count(),
            'recovery' => $this->statistics->medianRecovery($from, $to, $ids),
            'hospitals' => $rows,
            'types' => $incidents->groupBy(fn (Incident $i) => $i->machine->type->label())->map->count()->sortDesc()->all(),
            'definitions' => Statistics::DEFINITIONS,
        ];
    }

    /**
     * Les six derniers mois, le mois choisi en dernier.
     *
     * @return list<array{month: string, opened: int, closed: int}>
     */
    public function history(Carbon $month, User $user): array
    {
        $count = fn (string $column, Carbon $from, Carbon $to) => Incident::query()->visibleTo($user)->where('status', '!=', IncidentStatus::Rejected)->whereBetween($column, [$from, $to])->count();

        return array_map(function (int $back) use ($month, $count) {
            $m = $month->copy()->startOfMonth()->subMonths($back);
            [$from, $to] = $this->bounds($m);

            return ['month' => $m->format('Y-m'), 'opened' => $count('first_reported_at', $from, $to), 'closed' => $count('verified_at', $from, $to)];
        }, range(5, 0));
    }

    public function csv(Carbon $month, User $user): string
    {
        [$from, $to] = $this->bounds($month);
        $out = fopen('php://temp', 'r+');
        fwrite($out, "\xEF\xBB\xBF");
        fputcsv($out, ['suivi', 'hopital', 'machine', 'type', 'service', 'gravite', 'symptome', 'etat', 'signalee_le', 'verifiee_le', 'delai_heures'], ';', '"', '', "\r\n");
        Incident::query()->visibleTo($user)->with(['machine', 'hospital'])->whereBetween('first_reported_at', [$from, $to])->orderBy('first_reported_at')
            ->each(function (Incident $i) use ($out) {
                fputcsv($out, array_map(self::safe(...), [
                    $i->ref, $i->hospital->name, $i->machine->name, $i->machine->type->label(), $i->machine->service, $i->severity->label(), $i->symptom->label(), $i->status->label(),
                    $i->first_reported_at->toIso8601String(), $i->verified_at?->toIso8601String() ?? '',
                    $i->verified_at ? number_format($i->first_reported_at->diffInMinutes($i->verified_at) / 60, 1, ',', '') : '',
                ]), ';', '"', '', "\r\n");
            });
        rewind($out);

        return (string) stream_get_contents($out);
    }

    /** Un tableur exécute une cellule qui commence par = + - @ : on la neutralise. */
    private static function safe(string $cell): string
    {
        return preg_match('/^[=+\-@\t\r]/', $cell) ? "'".$cell : $cell;
    }

    /** @return array{0: Carbon, 1: Carbon} */
    private function bounds(Carbon $month): array
    {
        $end = $month->copy()->endOfMonth();

        return [$month->copy()->startOfMonth(), $end->isFuture() ? now() : $end];
    }
}
