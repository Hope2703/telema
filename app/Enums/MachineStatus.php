<?php

namespace App\Enums;

enum MachineStatus: string
{
    case InService = 'in_service';
    case Degraded = 'degraded';
    case Down = 'down';
    case Retired = 'retired';

    public function label(): string
    {
        return match ($this) {
            self::InService => 'En service',
            self::Degraded => 'Marche mal',
            self::Down => 'En panne',
            self::Retired => 'Réformée',
        };
    }

    /** Valeurs comptées comme « debout ». Voir DECISIONS.md, n° 5. */
    public const STANDING = ['in_service', 'degraded'];
}
