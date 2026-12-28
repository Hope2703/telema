<?php

namespace App\Enums;

/** Cycle de vie d'une panne. Cette liste est la seule source des passages permis. */
enum IncidentStatus: string
{
    case Reported = 'reported';
    case Confirmed = 'confirmed';
    case Assigned = 'assigned';
    case InProgress = 'in_progress';
    case WaitingPart = 'waiting_part';
    case Repaired = 'repaired';
    case Verified = 'verified';
    case Rejected = 'rejected';
    case Reopened = 'reopened';

    public function label(): string
    {
        return match ($this) {
            self::Reported => 'Signalée',
            self::Confirmed => 'Confirmée',
            self::Assigned => 'Assignée',
            self::InProgress => 'En cours',
            self::WaitingPart => 'En attente de pièce',
            self::Repaired => 'Réparée, à vérifier',
            self::Verified => 'Vérifiée',
            self::Rejected => 'Rejetée',
            self::Reopened => 'Rouverte',
        };
    }

    /** @return list<self> */
    public function next(): array
    {
        return match ($this) {
            self::Reported => [self::Confirmed, self::Rejected],
            self::Confirmed => [self::Assigned, self::Rejected],
            self::Assigned => [self::Assigned, self::InProgress, self::Rejected],
            self::InProgress => [self::WaitingPart, self::Repaired, self::Assigned],
            self::WaitingPart => [self::InProgress, self::Repaired, self::Assigned],
            self::Repaired => [self::Verified, self::Reopened],
            self::Verified, self::Rejected => [self::Reopened],
            self::Reopened => [self::Assigned, self::InProgress, self::Rejected],
        };
    }

    public function canBecome(self $to): bool
    {
        return in_array($to, $this->next(), true);
    }

    public function isClosed(): bool
    {
        return in_array($this->value, self::CLOSED, true);
    }

    public const CLOSED = ['verified', 'rejected'];

    /** États que seul le responsable peut donner. */
    public function isManagerOnly(): bool
    {
        return in_array($this, [self::Confirmed, self::Assigned, self::Verified, self::Rejected, self::Reopened], true);
    }
}
