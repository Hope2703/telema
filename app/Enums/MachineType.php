<?php

namespace App\Enums;

enum MachineType: string
{
    case Incubator = 'incubator';
    case OxygenConcentrator = 'oxygen_concentrator';
    case Monitor = 'monitor';
    case Ultrasound = 'ultrasound';
    case Autoclave = 'autoclave';
    case VaccineFridge = 'vaccine_fridge';
    case Xray = 'xray';
    case Generator = 'generator';

    public function label(): string
    {
        return match ($this) {
            self::Incubator => 'Couveuse',
            self::OxygenConcentrator => 'Concentrateur d\'oxygène',
            self::Monitor => 'Moniteur',
            self::Ultrasound => 'Échographe',
            self::Autoclave => 'Autoclave',
            self::VaccineFridge => 'Réfrigérateur à vaccins',
            self::Xray => 'Radiographie',
            self::Generator => 'Groupe électrogène',
        };
    }

    /** Avec l'article, pour écrire des phrases : « la dernière couveuse ». */
    public function isFeminine(): bool
    {
        return in_array($this, [self::Incubator, self::Xray], true);
    }

    public function isVital(): bool
    {
        return in_array($this->value, config('telema.vital_types'), true);
    }

    /** @return list<Symptom> */
    public function symptoms(): array
    {
        return match ($this) {
            self::Incubator => [Symptom::NoPower, Symptom::Alarm, Symptom::Overheating, Symptom::Leak, Symptom::Broken, Symptom::Other],
            self::OxygenConcentrator => [Symptom::NoPower, Symptom::Alarm, Symptom::Overheating, Symptom::Leak, Symptom::Broken, Symptom::Other],
            self::Monitor => [Symptom::NoPower, Symptom::Alarm, Symptom::NoImage, Symptom::Broken, Symptom::Other],
            self::Ultrasound => [Symptom::NoPower, Symptom::NoImage, Symptom::Overheating, Symptom::Broken, Symptom::Other],
            self::Autoclave => [Symptom::NoPower, Symptom::Alarm, Symptom::Overheating, Symptom::Leak, Symptom::Broken, Symptom::Other],
            self::VaccineFridge => [Symptom::NoPower, Symptom::NotCold, Symptom::Alarm, Symptom::Leak, Symptom::Broken, Symptom::Other],
            self::Xray => [Symptom::NoPower, Symptom::NoImage, Symptom::Alarm, Symptom::Broken, Symptom::Other],
            self::Generator => [Symptom::NoPower, Symptom::Overheating, Symptom::Leak, Symptom::Alarm, Symptom::Broken, Symptom::Other],
        };
    }
}
