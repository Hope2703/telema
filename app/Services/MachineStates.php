<?php

namespace App\Services;

use App\Enums\MachineStatus;
use App\Models\Machine;
use App\Models\MachineState;
use Illuminate\Support\Carbon;

class MachineStates
{
    public function set(Machine $machine, MachineStatus $status, ?Carbon $at = null): void
    {
        $at ??= now();
        $current = MachineState::query()->where('machine_id', $machine->id)->whereNull('ended_at')->latest('started_at')->first();
        if ($current?->status === $status->value) {
            return;
        }
        // Une action reçue en retard ne peut pas commencer avant la période en cours.
        if ($current && $at->lt($current->started_at)) {
            $at = $current->started_at->copy();
        }
        $current?->update(['ended_at' => $at]);
        MachineState::query()->create(['machine_id' => $machine->id, 'status' => $status->value, 'started_at' => $at]);
        $machine->update(['status' => $status]);
    }
}
