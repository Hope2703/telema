<?php

namespace App\Enums;

enum Severity: string
{
    case Down = 'down';
    case Degraded = 'degraded';

    public function label(): string
    {
        return $this === self::Down ? 'Ne marche plus' : 'Marche mal';
    }
}
