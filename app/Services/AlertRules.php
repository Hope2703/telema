<?php

namespace App\Services;

use App\Enums\AlertType;
use App\Enums\IncidentStatus;
use App\Enums\MachineStatus;
use App\Enums\MachineType;
use App\Enums\Severity;
use App\Models\Alert;
use App\Models\Hospital;
use App\Models\Incident;
use App\Models\Machine;

/** Des règles simples, chacune expliquée à l'écran par ses propres chiffres. */
class AlertRules
{
    public function __construct(private readonly Notifier $notifier) {}

    public function afterBreakdown(Incident $incident): void
    {
        $machine = Machine::query()->with('hospital')->findOrFail($incident->machine_id);
        if ($incident->severity === Severity::Down) {
            $this->lastStanding($incident, $machine);
        }
        $this->twinPart($incident, $machine);
        $this->recurrent($incident, $machine);
    }

    private function lastStanding(Incident $incident, Machine $machine): void
    {
        if (! $machine->type->isVital()) {
            return;
        }
        $same = Machine::query()->where('hospital_id', $machine->hospital_id)->where('type', $machine->type)
            ->where('status', '!=', MachineStatus::Retired);
        $total = (clone $same)->count();
        $standing = (clone $same)->whereIn('status', MachineStatus::STANDING)->count();
        if ($standing > 0) {
            return;
        }
        $last = $machine->type->isFeminine() ? 'la dernière' : 'le dernier';
        $this->raise(AlertType::LastStanding, $incident, $machine, "C'était {$last} ".mb_strtolower($machine->type->label()).' en service de cet hôpital.', [
            'type' => $machine->type->label(),
            'total' => $total,
            'standing' => $standing,
            'sisters' => $this->sisters($machine->hospital, $machine->type),
        ]);
    }

    /**
     * Hôpitaux les plus proches avec ce type en service. N'expose que le strict nécessaire.
     *
     * @return list<array{hospital_id: int, hospital: string, city: string, in_service: int, distance_km: float}>
     */
    public function sisters(Hospital $from, MachineType $type): array
    {
        return Hospital::query()->whereKeyNot($from->id)
            ->withCount(['machines as in_service' => fn ($q) => $q->where('type', $type)->where('status', MachineStatus::InService)])
            ->get()
            ->filter(fn (Hospital $h) => $h->getAttribute('in_service') > 0)
            ->map(fn (Hospital $h) => [
                'hospital_id' => $h->id,
                'hospital' => $h->name,
                'city' => $h->city,
                'in_service' => (int) $h->getAttribute('in_service'),
                'distance_km' => round($from->distanceTo($h), 1),
            ])
            ->sortBy('distance_km')->take((int) Settings::get('sister_count'))->values()->all();
    }

    private function twinPart(Incident $incident, Machine $machine): void
    {
        $twins = Machine::query()->with('hospital')->where('brand', $machine->brand)->where('model', $machine->model)
            ->where('type', $machine->type)->where('status', MachineStatus::Retired)->whereKeyNot($machine->id)->limit(5)->get();
        if ($twins->isEmpty()) {
            return;
        }
        $this->raise(AlertType::TwinPart, $incident, $machine, 'Une machine du même modèle est réformée. Ses pièces pourraient servir, sous réserve de l\'avis du technicien.', [
            'model' => $machine->brand.' '.$machine->model,
            'twins' => $twins->map(fn (Machine $m) => ['name' => $m->name, 'hospital' => $m->hospital->name, 'retired_on' => $m->retired_at?->toDateString()])->all(),
        ]);
    }

    private function recurrent(Incident $incident, Machine $machine): void
    {
        [$days, $limit] = [(int) Settings::get('recurrence_days'), (int) Settings::get('recurrence_count')];
        $count = $this->recentCount($machine, $days);
        if ($count < $limit || $machine->under_watch) {
            return;
        }
        $machine->update(['under_watch' => true]);
        $this->raise(AlertType::Recurrent, $incident, $machine, "{$count} pannes en {$days} jours : machine à surveiller.", [
            'count' => $count, 'limit' => $limit, 'days' => $days,
        ]);
    }

    private function recentCount(Machine $machine, int $days): int
    {
        return $machine->incidents()->where('status', '!=', IncidentStatus::Rejected)
            ->where('first_reported_at', '>=', now()->subDays($days))->count();
    }

    /** Chaque nuit : retire la surveillance quand la période est redevenue calme. */
    public function refreshWatch(): void
    {
        [$days, $limit] = [(int) Settings::get('recurrence_days'), (int) Settings::get('recurrence_count')];
        foreach (Machine::query()->where('under_watch', true)->get() as $machine) {
            if ($this->recentCount($machine, $days) < $limit) {
                $machine->update(['under_watch' => false]);
                Alert::query()->where('type', AlertType::Recurrent)->where('machine_id', $machine->id)
                    ->whereNull('resolved_at')->update(['resolved_at' => now()]);
            }
        }
    }

    public function afterStanding(Incident $incident): void
    {
        $machine = Machine::query()->findOrFail($incident->machine_id);
        Alert::query()->whereNull('resolved_at')->where('type', '!=', AlertType::Recurrent)
            ->where(fn ($q) => $q->where('incident_id', $incident->id)
                // Une autre couveuse se relève : l'hôpital n'est plus à zéro.
                ->orWhere(fn ($q) => $q->where('type', AlertType::LastStanding)->where('hospital_id', $machine->hospital_id)
                    ->whereHas('machine', fn ($q) => $q->where('type', $machine->type))))
            ->update(['resolved_at' => now()]);
    }

    /**
     * Panne vitale sans réponse : le responsable, puis l'agence, une seule fois chacun.
     *
     * @return int nombre d'alertes créées
     */
    public function escalate(): int
    {
        $raised = 0;
        $steps = [
            ['escalated_manager_at', (int) Settings::get('escalation_manager_minutes'), AlertType::EscalationManager],
            ['escalated_agency_at', (int) Settings::get('escalation_agency_minutes'), AlertType::EscalationAgency],
        ];
        foreach ($steps as [$column, $minutes, $type]) {
            $late = Incident::query()->where('status', IncidentStatus::Reported)->where('severity', Severity::Down)
                ->whereNull($column)->where('created_at', '<=', now()->subMinutes($minutes))
                ->whereHas('machine', fn ($q) => $q->whereIn('type', config('telema.vital_types')))->get();
            foreach ($late as $incident) {
                // Le « where null » dans la mise à jour empêche deux planificateurs d'escalader ensemble.
                if (! Incident::query()->whereKey($incident->id)->whereNull($column)->update([$column => now()])) {
                    continue;
                }
                $machine = Machine::query()->findOrFail($incident->machine_id);
                $this->raise($type, $incident, $machine, "Panne vitale sans réponse depuis plus de {$minutes} minutes.", [
                    'minutes' => $minutes,
                    'received_at' => $incident->created_at?->toIso8601String(),
                    'type' => $machine->type->label(),
                ]);
                $raised++;
            }
        }

        return $raised;
    }

    /** @param array<string, mixed> $facts */
    private function raise(AlertType $type, Incident $incident, Machine $machine, string $message, array $facts): void
    {
        $alert = Alert::query()->firstOrCreate(['dedupe_key' => $type->value.':'.$incident->id], [
            'type' => $type,
            'level' => $type->level(),
            'hospital_id' => $machine->hospital_id,
            'machine_id' => $machine->id,
            'incident_id' => $incident->id,
            'message' => $message,
            'facts' => $facts,
            'created_at' => now(),
        ]);
        if ($alert->wasRecentlyCreated) {
            $this->notifier->alerted($alert);
        } elseif ($alert->resolved_at) {
            // Panne rouverte : l'alerte reprend avec des chiffres à jour.
            $alert->update(['resolved_at' => null, 'facts' => $facts, 'message' => $message]);
        }
    }
}
