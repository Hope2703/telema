<?php

namespace App\Services;

use App\Enums\IncidentStatus;
use App\Enums\MachineStatus;
use App\Enums\Severity;
use App\Events\Live;
use App\Models\Incident;
use App\Models\Journal;
use App\Models\Machine;
use App\Models\Report;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Seul endroit où une panne naît et change d'état. */
class IncidentService
{
    public function __construct(
        private readonly JournalWriter $journal,
        private readonly MachineStates $states,
        private readonly AlertRules $rules,
        private readonly PhotoStore $photos,
        private readonly Notifier $notifier,
    ) {}

    /**
     * Enregistre un signalement, sans jamais créer deux pannes ouvertes pour une machine.
     *
     * @return array{incident: Incident, outcome: 'created'|'confirmed'|'duplicate'|'already_yours'|'late'}
     */
    public function report(Machine $machine, ReportInput $input): array
    {
        // La photo est vérifiée avant d'ouvrir la transaction : le verrou reste court.
        $jpeg = $input->photo ? $this->photos->sanitize($input->photo) : null;

        return DB::transaction(function () use ($machine, $input, $jpeg) {
            // Le verrou sur la machine met en file les signalements simultanés.
            $machine = Machine::query()->lockForUpdate()->findOrFail($machine->id);

            $known = Report::query()->with('incident')->where('client_uuid', $input->clientUuid)->first();
            if ($known) {
                return ['incident' => $known->incident, 'outcome' => 'duplicate'];
            }
            if ($machine->status === MachineStatus::Retired) {
                throw new BusinessRuleException('Cette machine est réformée. Elle ne peut plus être signalée.', 'retired');
            }

            $incident = $machine->openIncident()->first();
            if ($incident) {
                return $this->addConfirmation($machine, $incident, $input, $jpeg, 'confirmed');
            }

            // Parti hors ligne avant une remise en service : la panne est déjà réglée, on complète son histoire.
            $settled = $machine->incidents()->where('first_reported_at', '<=', $input->reportedAt)
                ->where('closed_at', '>', $input->reportedAt)->latest('closed_at')->first();
            if ($settled) {
                return $this->addConfirmation($machine, $settled, $input, $jpeg, 'late');
            }

            return ['incident' => $this->open($machine, $input, $jpeg), 'outcome' => 'created'];
        });
    }

    private function open(Machine $machine, ReportInput $input, ?string $jpeg): Incident
    {
        $incident = Incident::query()->create([
            'ref' => $this->newRef(),
            'machine_id' => $machine->id,
            'hospital_id' => $machine->hospital_id,
            'status' => IncidentStatus::Reported,
            'severity' => $input->severity,
            'symptom' => $input->symptom,
            'first_reported_at' => $input->reportedAt,
        ]);
        $this->saveReport($incident, $input, $jpeg);
        $this->journal->write($machine, 'reported', null, $incident, null, IncidentStatus::Reported, [
            'severity' => $input->severity->value,
            'symptom' => $input->symptom->value,
            'comment' => $input->comment,
        ], at: $input->reportedAt);
        $this->states->set($machine, $this->statusFor($input->severity), $input->reportedAt);
        $this->rules->afterBreakdown($incident);
        $this->notifier->reported($incident);
        Live::changed($incident->hospital_id, 'reported', $incident->ref);

        return $incident;
    }

    /** @return array{incident: Incident, outcome: 'confirmed'|'already_yours'|'late'} */
    private function addConfirmation(Machine $machine, Incident $incident, ReportInput $input, ?string $jpeg, string $outcome): array
    {
        $worse = $outcome === 'confirmed' && $incident->severity === Severity::Degraded && $input->severity === Severity::Down;
        $mine = $input->deviceId
            && $incident->reports()->where('device_id', $input->deviceId)->exists();

        if (! $mine) {
            $this->saveReport($incident, $input, $jpeg);
            $this->journal->write($machine, $outcome === 'late' ? 'late_report' : 'confirmation', null, $incident, data: [
                'severity' => $input->severity->value,
                'symptom' => $input->symptom->value,
                'comment' => $input->comment,
            ], at: $input->reportedAt);
        }
        if ($worse) {
            $incident->update(['severity' => Severity::Down]);
            $this->journal->write($machine, 'worsened', null, $incident, at: $input->reportedAt);
            $this->states->set($machine, MachineStatus::Down, $input->reportedAt);
            $this->rules->afterBreakdown($incident);
        }
        if (! $mine || $worse) {
            Live::changed($incident->hospital_id, 'confirmation', $incident->ref);
        }

        /** @var 'confirmed'|'already_yours'|'late' $final */
        $final = $mine ? 'already_yours' : $outcome;

        return ['incident' => $incident, 'outcome' => $final];
    }

    private function saveReport(Incident $incident, ReportInput $input, ?string $jpeg): void
    {
        $photo = $jpeg ? $this->photos->save($jpeg, $incident) : null;
        $incident->reports()->create([
            'client_uuid' => $input->clientUuid,
            'device_id' => $input->deviceId,
            'severity' => $input->severity,
            'symptom' => $input->symptom,
            'comment' => $input->comment,
            'photo_id' => $photo?->id,
            'locale' => $input->locale,
            'reported_at' => $input->reportedAt,
            'received_at' => now(),
        ]);
    }

    /**
     * Change l'état d'une panne, ou refuse.
     *
     * @param  array{technician?: User, reason?: string, note?: string|null, checklist?: list<string>}  $data
     */
    public function transition(Incident $incident, IncidentStatus $to, User $user, array $data = [], ?string $clientUuid = null, ?Carbon $at = null, bool $force = false): Incident
    {
        return DB::transaction(function () use ($incident, $to, $user, $data, $clientUuid, $at, $force) {
            $machine = Machine::query()->lockForUpdate()->findOrFail($incident->machine_id);
            $incident = Incident::query()->lockForUpdate()->findOrFail($incident->id);
            $from = $incident->status;
            $at ??= now();

            if (! $force && ! $from->canBecome($to)) {
                throw new BusinessRuleException(
                    "Passage impossible : une panne « {$from->label()} » ne peut pas devenir « {$to->label()} ».", 'transition');
            }

            $changes = ['status' => $to, 'version' => $incident->version + 1];
            $log = array_filter(['note' => $data['note'] ?? null]);

            switch ($to) {
                case IncidentStatus::Assigned:
                    $technician = $data['technician'] ?? null;
                    if (! $technician || ! $technician->isTechnician() || ! $technician->is_active || $technician->hospital_id !== $incident->hospital_id) {
                        throw new BusinessRuleException('Choisissez un technicien actif de cet hôpital.', 'technician');
                    }
                    $changes += ['assigned_to' => $technician->id, 'accepted_at' => $technician->is($user) ? $at : null];
                    $log['technician'] = $technician->name;
                    break;
                case IncidentStatus::Rejected:
                    if (blank($data['reason'] ?? null)) {
                        throw new BusinessRuleException('Donnez le motif du rejet.', 'reason');
                    }
                    $changes += ['rejected_reason' => $data['reason'], 'closed_at' => $at];
                    $log['reason'] = $data['reason'];
                    break;
                case IncidentStatus::InProgress:
                    $changes['accepted_at'] = $incident->accepted_at ?? $at;
                    break;
                case IncidentStatus::Repaired:
                    $changes['repaired_at'] = $at;
                    break;
                case IncidentStatus::Verified:
                    if (count(array_intersect(self::CHECKLIST_KEYS, $data['checklist'] ?? [])) !== count(self::CHECKLIST_KEYS)) {
                        throw new BusinessRuleException('Cochez tous les contrôles avant de remettre la machine en service.', 'checklist');
                    }
                    $changes += ['verified_at' => $at, 'closed_at' => $at];
                    $log['checklist'] = self::CHECKLIST_KEYS;
                    break;
                case IncidentStatus::Reopened:
                    $open = Incident::query()->open()->where('machine_id', $machine->id)->whereKeyNot($incident->id)->exists();
                    if ($open) {
                        throw new BusinessRuleException('Une autre panne est déjà ouverte sur cette machine.', 'already_open');
                    }
                    if ($machine->status === MachineStatus::Retired) {
                        throw new BusinessRuleException('Cette machine est réformée.', 'retired');
                    }
                    $changes += ['closed_at' => null, 'verified_at' => null, 'repaired_at' => null, 'rejected_reason' => null];
                    $log = array_filter([...$log, 'reason' => $data['reason'] ?? null]);
                    break;
                default:
            }

            $incident->update($changes);
            $this->journal->write($machine, $force ? 'forced' : 'transition', $user, $incident, $from, $to, $log, $clientUuid, $at);

            if ($to->isClosed()) {
                $this->states->set($machine, MachineStatus::InService, $at);
                $this->rules->afterStanding($incident);
            } elseif ($from->isClosed()) {
                $this->states->set($machine, $this->statusFor($incident->severity), $at);
                $this->rules->afterBreakdown($incident);
            }
            $this->notifier->transitioned($incident, $from, $to, $user);
            Live::changed($incident->hospital_id, $to->value, $incident->ref);

            return $incident;
        });
    }

    /** Le technicien dit « j'arrive ». L'état ne change pas s'il est déjà assigné. */
    public function accept(Incident $incident, User $technician, ?string $clientUuid = null, ?Carbon $at = null): Incident
    {
        if (in_array($incident->status, [IncidentStatus::Confirmed, IncidentStatus::Reopened], true)
            && ($incident->assigned_to === null || $incident->assigned_to === $technician->id)) {
            return $this->transition($incident, IncidentStatus::Assigned, $technician, ['technician' => $technician], $clientUuid, $at);
        }

        return DB::transaction(function () use ($incident, $technician, $clientUuid, $at) {
            $incident = Incident::query()->with('machine')->lockForUpdate()->findOrFail($incident->id);
            if ($incident->status !== IncidentStatus::Assigned || $incident->assigned_to !== $technician->id) {
                throw new BusinessRuleException('Cette intervention ne vous est plus attribuée.', 'transition');
            }
            if (! $incident->accepted_at) {
                $incident->update(['accepted_at' => $at ?? now(), 'version' => $incident->version + 1]);
                $this->journal->write($incident->machine, 'accepted', $technician, $incident, clientUuid: $clientUuid, at: $at);
                Live::changed($incident->hospital_id, 'accepted', $incident->ref);
            }

            return $incident;
        });
    }

    /**
     * Note, pièce ou photo : ne change pas l'état.
     *
     * @param  array{note?: string|null, part?: array{name: string, quantity: int}|null, jpeg?: string|null}  $data
     */
    public function annotate(Incident $incident, User $user, array $data, ?string $clientUuid = null, ?Carbon $at = null): void
    {
        DB::transaction(function () use ($incident, $user, $data, $clientUuid, $at) {
            Machine::query()->lockForUpdate()->findOrFail($incident->machine_id);
            if ($clientUuid && Journal::query()->where('client_uuid', $clientUuid)->exists()) {
                return;
            }
            $log = array_filter(['note' => $data['note'] ?? null, 'part' => $data['part'] ?? null]);
            $type = 'note';
            if ($part = $data['part'] ?? null) {
                $type = 'part';
                $incident->parts()->create(['user_id' => $user->id, 'name' => $part['name'], 'quantity' => $part['quantity'], 'created_at' => $at ?? now()]);
            }
            if ($jpeg = $data['jpeg'] ?? null) {
                $type = 'photo';
                $log['photo'] = $this->photos->save($jpeg, $incident, $user)->id;
            }
            $this->journal->write($incident->machine, $type, $user, $incident, data: $log, clientUuid: $clientUuid, at: $at);
            Live::changed($incident->hospital_id, $type, $incident->ref);
        });
    }

    public const CHECKLIST = [
        'powers_on' => 'La machine s\'allume et reste allumée',
        'tested' => 'Elle a été essayée sans patient',
        'alarms' => 'Les alarmes et protections fonctionnent',
        'clean' => 'Elle est propre et à sa place',
    ];

    public const CHECKLIST_KEYS = ['powers_on', 'tested', 'alarms', 'clean'];

    private function statusFor(Severity $severity): MachineStatus
    {
        return $severity === Severity::Down ? MachineStatus::Down : MachineStatus::Degraded;
    }

    private function newRef(): string
    {
        // 29^8 possibilités : le numéro ouvre la page de suivi, il ne doit pas se deviner.
        do {
            $code = Machine::randomCode(8);
            $ref = substr($code, 0, 4).'-'.substr($code, 4);
        } while (Incident::query()->where('ref', $ref)->exists());

        return $ref;
    }
}
