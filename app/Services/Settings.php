<?php

namespace App\Services;

use App\Models\Setting;

/** Réglages modifiables par l'agence. Relus à chaque requête et à chaque tâche (liaison « scoped »). */
class Settings
{
    /** @var array<string, mixed>|null */
    private ?array $values = null;

    public static function get(string $key): mixed
    {
        return app(self::class)->all()[$key] ?? null;
    }

    /** @return array<string, mixed> */
    public function all(): array
    {
        return $this->values ??= [
            ...config('telema.defaults'),
            ...Setting::query()->pluck('value', 'key')->all(),
        ];
    }

    /** @param array<string, mixed> $values */
    public function save(array $values): void
    {
        foreach (array_intersect_key($values, config('telema.defaults')) as $key => $value) {
            Setting::query()->updateOrCreate(['key' => $key], ['value' => $value]);
        }
        $this->values = null;
    }
}
