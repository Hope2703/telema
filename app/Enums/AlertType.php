<?php

namespace App\Enums;

enum AlertType: string
{
    case LastStanding = 'last_standing';
    case EscalationManager = 'escalation_manager';
    case EscalationAgency = 'escalation_agency';
    case Recurrent = 'recurrent';
    case TwinPart = 'twin_part';

    public function label(): string
    {
        return match ($this) {
            self::LastStanding => 'Dernière debout',
            self::EscalationManager => 'Sans réponse : responsable prévenu',
            self::EscalationAgency => 'Sans réponse : agence prévenue',
            self::Recurrent => 'Panne à répétition',
            self::TwinPart => 'Pièce jumelle',
        };
    }

    public function level(): string
    {
        return match ($this) {
            self::LastStanding => 'max',
            self::EscalationManager, self::EscalationAgency => 'high',
            default => 'info',
        };
    }
}
