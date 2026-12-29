<?php

namespace App\Services;

use App\Enums\IncidentStatus;
use App\Enums\Severity;
use App\Enums\Symptom;
use App\Models\Journal;

/** Transforme une ligne du journal en phrase simple. */
class JournalText
{
    /** @return array{id: int, type: string, text: string, detail: ?string, actor: string, at: ?string, to: ?string, photo: ?string, ref: ?string} */
    public static function line(Journal $j, bool $public = false): array
    {
        $d = $j->data ?? [];
        $detail = $d['note'] ?? $d['reason'] ?? $d['comment'] ?? null;

        return [
            'id' => $j->id,
            'type' => $j->type,
            'text' => self::text($j, $public ? array_diff_key($d, ['technician' => 0]) : $d),
            'detail' => $public ? null : $detail,
            // Le suivi public ne donne pas de nom de personne.
            'actor' => $public ? ($j->user_id ? 'Équipe de l\'hôpital' : 'Signaleur') : $j->actor,
            'at' => $j->happened_at->toIso8601String(),
            'to' => $j->to_status,
            'photo' => $public ? null : ($d['photo'] ?? null),
            'ref' => $j->relationLoaded('incident') ? $j->incident?->ref : null,
        ];
    }

    /** @param array<string, mixed> $d */
    private static function text(Journal $j, array $d): string
    {
        $symptom = isset($d['symptom']) ? mb_strtolower(Symptom::from($d['symptom'])->label()) : '';
        $severity = isset($d['severity']) ? mb_strtolower(Severity::from($d['severity'])->label()) : '';

        return match ($j->type) {
            'reported' => "Panne signalée : {$severity}, {$symptom}",
            'confirmation' => "Confirmée par une autre personne : {$severity}, {$symptom}",
            'late_report' => 'Signalement reçu en retard, déjà réglé',
            'worsened' => 'La machine marchait mal, elle ne marche plus',
            'accepted' => 'Intervention acceptée',
            'note' => 'Note ajoutée',
            'part' => 'Pièce utilisée : '.($d['part']['quantity'] ?? 1).' × '.($d['part']['name'] ?? ''),
            'photo' => 'Photo ajoutée',
            'conflict' => 'Action faite hors ligne, à départager : '.IncidentStatus::from($d['submitted'])->label(),
            'conflict_resolved' => $d['kept'] === 'field' ? 'Version du terrain gardée' : 'Version du serveur gardée',
            'maintenance' => 'Maintenance préventive faite',
            'created' => 'Machine ajoutée à l\'inventaire',
            'updated' => 'Fiche modifiée : '.implode(', ', $d['fields'] ?? []),
            'retired' => 'Machine réformée',
            'inventory_confirmed' => 'Inventaire confirmé à jour',
            'transition', 'forced' => match (IncidentStatus::from((string) $j->to_status)) {
                IncidentStatus::Confirmed => 'Panne confirmée',
                IncidentStatus::Assigned => 'Assignée à '.($d['technician'] ?? 'un technicien'),
                IncidentStatus::InProgress => $j->from_status === 'waiting_part' ? 'Intervention reprise' : 'Intervention démarrée',
                IncidentStatus::WaitingPart => 'En attente d\'une pièce',
                IncidentStatus::Repaired => 'Déclarée réparée, à vérifier',
                IncidentStatus::Verified => 'Vérifiée : remise en service',
                IncidentStatus::Rejected => 'Signalement rejeté',
                IncidentStatus::Reopened => 'Panne rouverte',
                IncidentStatus::Reported => 'Panne signalée',
            },
            default => $j->type,
        };
    }
}
