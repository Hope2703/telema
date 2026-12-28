<?php

namespace App\Enums;

enum Role: string
{
    case Technician = 'technician';
    case Manager = 'manager';
    case Agency = 'agency';

    public function label(): string
    {
        return match ($this) {
            self::Technician => 'Technicien',
            self::Manager => 'Responsable d\'hôpital',
            self::Agency => 'Agence nationale',
        };
    }
}
