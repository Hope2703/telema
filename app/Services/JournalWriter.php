<?php

namespace App\Services;

use App\Enums\IncidentStatus;
use App\Models\Hospital;
use App\Models\Incident;
use App\Models\Journal;
use App\Models\Machine;
use App\Models\User;
use Illuminate\Support\Carbon;

class JournalWriter
{
    /** @param array<string, mixed> $data */
    public function write(
        Machine|Hospital $about,
        string $type,
        ?User $user = null,
        ?Incident $incident = null,
        ?IncidentStatus $from = null,
        ?IncidentStatus $to = null,
        array $data = [],
        ?string $clientUuid = null,
        ?Carbon $at = null,
        ?string $actor = null,
    ): Journal {
        $hospitalId = $about instanceof Machine ? $about->hospital_id : $about->id;

        $entry = Journal::query()->create([
            'hospital_id' => $hospitalId,
            'machine_id' => $about instanceof Machine ? $about->id : null,
            'incident_id' => $incident?->id,
            'user_id' => $user?->id,
            'actor' => $actor ?? ($user ? $user->name : 'Signaleur'),
            'type' => $type,
            'from_status' => $from?->value,
            'to_status' => $to?->value,
            'data' => $data ?: null,
            'client_uuid' => $clientUuid,
            'happened_at' => $at ?? now(),
            'recorded_at' => now(),
        ]);
        Hospital::query()->whereKey($hospitalId)->update(['last_update_at' => now()]);

        return $entry;
    }
}
