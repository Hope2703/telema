<?php

namespace App\Enums;

enum Symptom: string
{
    case NoPower = 'no_power';
    case Alarm = 'alarm';
    case Overheating = 'overheating';
    case Leak = 'leak';
    case Broken = 'broken';
    case NotCold = 'not_cold';
    case NoImage = 'no_image';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::NoPower => 'Ne s\'allume pas',
            self::Alarm => 'Alarme',
            self::Overheating => 'Chauffe trop',
            self::Leak => 'Fuite',
            self::Broken => 'Pièce cassée',
            self::NotCold => 'Ne refroidit plus',
            self::NoImage => 'Pas d\'image',
            self::Other => 'Autre',
        };
    }
}
