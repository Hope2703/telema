<?php

namespace App\Services;

use Illuminate\Support\Carbon;
use Throwable;

/** Corrige l'heure du téléphone : l'écart entre les deux horloges est mesuré au moment de l'envoi. */
class ClientClock
{
    public static function resolve(?string $happenedAt, ?string $clientNow, int $maxDays = 30): Carbon
    {
        $now = now();
        try {
            $happened = Carbon::parse($happenedAt ?? '');
            $phoneNow = Carbon::parse($clientNow ?? '');
        } catch (Throwable) {
            return $now;
        }
        if (! $happenedAt || ! $clientNow) {
            return $now;
        }
        $agoSeconds = max(0, $phoneNow->getTimestamp() - $happened->getTimestamp());

        return $now->copy()->subSeconds(min($agoSeconds, $maxDays * 86400));
    }
}
