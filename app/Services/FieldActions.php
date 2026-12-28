<?php

namespace App\Services;

use App\Enums\IncidentStatus;
use App\Events\Live;
use App\Models\Conflict;
use App\Models\Incident;
use App\Models\Journal;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Actions du technicien, souvent préparées hors ligne et reçues en retard. */
class FieldActions
{
    private const TARGETS = [
        'start' => IncidentStatus::InProgress,
        'wait_part' => IncidentStatus::WaitingPart,
        'repair' => IncidentStatus::Repaired,
    ];

    public function __construct(
        private readonly IncidentService $incidents,
        private readonly JournalWriter $journal,
        private readonly Notifier $notifier,
    ) {}

    /**
     * @param  array{uuid: string, action: string, base_version: int, note?: ?string, part?: array{name: string, quantity: int}|null, jpeg?: ?string}  $in
     * @return 'applied'|'duplicate'|'conflict'
     */
    public function apply(Incident $incident, User $technician, array $in, Carbon $at): string
    {
        return DB::transaction(function () use ($incident, $technician, $in, $at) {
            // Même verrou que les autres écritures : deux envois identiques passent l'un après l'autre.
            $incident->machine()->lockForUpdate()->first();
            if (Journal::query()->where('client_uuid', $in['uuid'])->exists()) {
                return Conflict::query()->where('client_uuid', $in['uuid'])->exists() ? 'conflict' : 'duplicate';
            }
            $incident->refresh();
            $target = $in['action'] === 'accept' ? IncidentStatus::Assigned : (self::TARGETS[$in['action']] ?? null);

            if (! $target) {
                $this->incidents->annotate($incident, $technician, $in, $in['uuid'], $at);

                return 'applied';
            }

            $mine = $incident->assigned_to === $technician->id;
            $free = $incident->assigned_to === null || $incident->status === IncidentStatus::Reopened;
            $possible = $in['action'] === 'accept'
                ? ($mine && $incident->status === IncidentStatus::Assigned)
                    || (($mine || $free) && in_array($incident->status, [IncidentStatus::Confirmed, IncidentStatus::Reopened], true))
                : $mine && $incident->status->canBecome($target);

            if ($possible) {
                $in['action'] === 'accept'
                    ? $this->incidents->accept($incident, $technician, $in['uuid'], $at)
                    : $this->incidents->transition($incident, $target, $technician, ['note' => $in['note'] ?? null], $in['uuid'], $at);

                return 'applied';
            }
            // Le téléphone avait la bonne version : ce n'est pas un conflit, c'est une action interdite.
            if ($in['base_version'] >= $incident->version) {
                throw new BusinessRuleException("Passage impossible depuis « {$incident->status->label()} ».", 'transition');
            }

            $this->keepBoth($incident, $technician, $target, $in, $at);

            return 'conflict';
        });
    }

    /** @param array{uuid: string, note?: ?string} $in */
    private function keepBoth(Incident $incident, User $technician, IncidentStatus $target, array $in, Carbon $at): void
    {
        Conflict::query()->create([
            'incident_id' => $incident->id, 'hospital_id' => $incident->hospital_id, 'user_id' => $technician->id,
            'submitted_status' => $target, 'current_status' => $incident->status, 'note' => $in['note'] ?? null,
            'client_uuid' => $in['uuid'], 'happened_at' => $at,
        ]);
        $this->journal->write($incident->machine, 'conflict', $technician, $incident, data: array_filter([
            'submitted' => $target->value, 'current' => $incident->status->value, 'note' => $in['note'] ?? null,
        ]), clientUuid: $in['uuid'], at: $at);
        $this->notifier->conflicted($incident);
        Live::changed($incident->hospital_id, 'conflict', $incident->ref);
    }

    /** Le responsable garde la version du serveur, ou applique celle du terrain. */
    public function resolve(Conflict $conflict, User $manager, bool $keepField): void
    {
        DB::transaction(function () use ($conflict, $manager, $keepField) {
            $conflict = Conflict::query()->lockForUpdate()->findOrFail($conflict->id);
            if ($conflict->resolved_at) {
                return;
            }
            $incident = $conflict->incident;
            if ($keepField) {
                if ($incident->status->isClosed()) {
                    throw new BusinessRuleException('Cette panne est close. Rouvrez-la d\'abord si le technicien a raison.', 'closed');
                }
                if ($conflict->submitted_status === IncidentStatus::Assigned || $incident->assigned_to !== $conflict->user_id) {
                    $this->incidents->transition($incident, IncidentStatus::Assigned, $manager, ['technician' => $conflict->user], force: true);
                    $incident->refresh();
                }
                if ($conflict->submitted_status !== IncidentStatus::Assigned) {
                    $this->incidents->transition($incident, $conflict->submitted_status, $manager, ['note' => $conflict->note], force: true);
                }
            }
            $conflict->update(['resolution' => $keepField ? 'field' : 'server', 'resolved_by' => $manager->id, 'resolved_at' => now()]);
            $this->journal->write($incident->machine, 'conflict_resolved', $manager, $incident, data: ['kept' => $keepField ? 'field' : 'server']);
            Live::changed($incident->hospital_id, 'conflict_resolved', $incident->ref);
        });
    }
}
