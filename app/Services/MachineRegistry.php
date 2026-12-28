<?php

namespace App\Services;

use App\Enums\MachineStatus;
use App\Enums\MachineType;
use App\Events\Live;
use App\Models\Machine;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class MachineRegistry
{
    /** @return array<string, list<mixed>> */
    public static function rules(int $hospitalId, ?int $ignore = null): array
    {
        return [
            'type' => ['required', Rule::enum(MachineType::class)],
            'name' => ['required', 'string', 'max:80'],
            'brand' => ['required', 'string', 'max:60'],
            'model' => ['required', 'string', 'max:60'],
            'serial' => ['nullable', 'string', 'max:80', Rule::unique('machines')->where('hospital_id', $hospitalId)->ignore($ignore)],
            'service' => ['required', 'string', 'max:80'],
            'commissioned_on' => ['nullable', 'date_format:Y-m-d', 'before_or_equal:today'],
            'maintenance_every_days' => ['nullable', 'integer', 'min:1', 'max:1825'],
            'next_maintenance_on' => ['nullable', 'date_format:Y-m-d'],
        ];
    }

    /** @param array<string, mixed> $data */
    public function create(array $data, User $by, ?int $hospitalId = null): Machine
    {
        return DB::transaction(function () use ($data, $by, $hospitalId) {
            do {
                $code = Machine::randomCode(6);
            } while (Machine::query()->where('short_code', $code)->exists());
            $every = $data['maintenance_every_days'] ?? null;

            $machine = Machine::query()->create([
                ...$data,
                'next_maintenance_on' => $data['next_maintenance_on'] ?? ($every ? today()->addDays((int) $every) : null),
                'hospital_id' => $hospitalId ?? $by->hospital_id,
                'token' => Str::random(32), 'short_code' => $code, 'status' => MachineStatus::InService,
            ]);
            $machine->states()->create(['status' => MachineStatus::InService->value, 'started_at' => now()]);
            app(JournalWriter::class)->write($machine, 'created', $by);
            Live::changed($machine->hospital_id, 'created');

            return $machine;
        });
    }

    /** @param array<string, mixed> $data */
    public function update(Machine $machine, array $data, User $by): void
    {
        $labels = ['type' => 'type', 'name' => 'nom', 'brand' => 'marque', 'model' => 'modèle', 'serial' => 'numéro de série', 'service' => 'service',
            'commissioned_on' => 'mise en service', 'maintenance_every_days' => 'fréquence de maintenance', 'next_maintenance_on' => 'prochaine maintenance'];
        DB::transaction(function () use ($machine, $data, $by, $labels) {
            $machine->fill($data);
            $changed = array_values(array_intersect_key($labels, $machine->getDirty()));
            if ($changed) {
                $machine->save();
                app(JournalWriter::class)->write($machine, 'updated', $by, data: ['fields' => $changed]);
            }
        });
    }
}
