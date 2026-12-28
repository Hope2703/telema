<?php

use App\Enums\IncidentStatus;
use App\Enums\MachineStatus;
use App\Enums\MachineType;
use App\Enums\Severity;
use App\Enums\Symptom;
use App\Models\Hospital;
use App\Models\Incident;
use App\Models\Machine;
use App\Models\User;
use App\Services\IncidentService;
use App\Services\ReportInput;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

pest()->extend(TestCase::class)->use(RefreshDatabase::class)->in('Feature');

function hospital(string $name = 'Hôpital Test A', float $lat = -4.3, float $lng = 15.3): Hospital
{
    return Hospital::query()->create(['name' => $name, 'province_code' => 'CD-KN', 'city' => 'Kinshasa', 'lat' => $lat, 'lng' => $lng, 'last_update_at' => now()]);
}

function machine(Hospital $h, string $type = 'incubator', string $status = 'in_service', string $model = 'MW-200'): Machine
{
    $m = Machine::query()->create([
        'hospital_id' => $h->id, 'type' => $type, 'name' => MachineType::from($type)->label(), 'brand' => 'Mwana', 'model' => $model, 'service' => 'Néonatologie',
        'token' => Str::random(32), 'short_code' => Machine::randomCode(6), 'status' => $status, 'retired_at' => $status === 'retired' ? now() : null,
    ]);
    $m->states()->create(['status' => $status, 'started_at' => now()->subDays(100)]);

    return $m;
}

function user(string $role, ?Hospital $h = null): User
{
    static $n = 0;
    $n++;

    return User::query()->create(['name' => "Test {$role} {$n}", 'email' => "{$role}{$n}@exemple.test", 'password' => 'mot-de-passe-de-test', 'role' => $role, 'hospital_id' => $h?->id, 'is_active' => true, 'notify_email' => true, 'notify_sms' => true])->refresh();
}

/** @return array<string, mixed> */
function reportBody(Machine $m, array $extra = []): array
{
    return [...['uuid' => (string) Str::uuid(), 'token' => $m->token, 'severity' => 'down', 'symptom' => 'no_power', 'device_id' => (string) Str::uuid()], ...$extra];
}

/** Ouvre une panne et l'amène à l'état voulu, par les vrais services. */
function incident(Machine $m, string $status = 'reported', ?User $technician = null): Incident
{
    $service = app(IncidentService::class);
    $incident = $service->report($m, new ReportInput((string) Str::uuid(), Severity::Down, Symptom::NoPower, now()))['incident'];
    $manager = user('manager', $m->hospital);
    $technician ??= user('technician', $m->hospital);
    foreach (['confirmed', 'assigned', 'in_progress', 'repaired', 'verified'] as $step) {
        if ($incident->status->value === $status) {
            break;
        }
        $incident = $service->transition($incident, IncidentStatus::from($step), in_array($step, ['in_progress', 'repaired'], true) ? $technician : $manager, [
            'technician' => $technician, 'checklist' => IncidentService::CHECKLIST_KEYS,
        ]);
    }

    return $incident->refresh();
}

function statusOf(Machine $m): MachineStatus
{
    return $m->refresh()->status;
}
