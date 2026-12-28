<?php

namespace App\Enums;

enum Role: string
{
    case Technician = 'technician';
    case Manager = 'manager';
    case Agency = 'agency';
    case Admin = 'admin';

    /** Ces rôles couvrent tout le pays et n'appartiennent à aucun hôpital. */
    public function isNational(): bool
    {
        return $this === self::Agency || $this === self::Admin;
    }

    public function label(): string
    {
        return match ($this) {
            self::Technician => 'Technicien',
            self::Manager => 'Responsable d\'hôpital',
            self::Agency => 'Agence nationale',
            self::Admin => 'Administrateur',
        };
    }
}
