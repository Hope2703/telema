<?php

namespace App\Http\Controllers\Api;

use App\Enums\IncidentStatus;
use App\Enums\MachineStatus;
use App\Enums\MachineType;
use App\Models\Hospital;
use App\Models\Incident;
use App\Models\Machine;
use App\Services\FhirDevice;
use App\Services\Statistics;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/** API en lecture seule. Les droits de l'utilisateur du jeton s'ajoutent aux droits du jeton. */
class V1Controller
{
    /** @return array<string, mixed> */
    private function one(Machine $m): array
    {
        return [
            'id' => $m->id, 'hospital_id' => $m->hospital_id, 'code' => $m->short_code, 'type' => $m->type->value, 'name' => $m->name, 'brand' => $m->brand, 'model' => $m->model,
            'serial' => $m->serial, 'service' => $m->service, 'status' => $m->status->value, 'under_watch' => $m->under_watch,
            'next_maintenance_on' => $m->next_maintenance_on?->toDateString(), 'updated_at' => $m->updated_at?->toIso8601String(),
        ];
    }

    public function machines(Request $request): JsonResponse
    {
        $f = $request->validate([
            'type' => ['nullable', Rule::enum(MachineType::class)], 'status' => ['nullable', Rule::enum(MachineStatus::class)], 'hospital_id' => ['nullable', 'integer'],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
        ]);
        $page = Machine::query()->visibleTo($request->user())
            ->when($f['type'] ?? null, fn ($q, $v) => $q->where('type', $v))->when($f['status'] ?? null, fn ($q, $v) => $q->where('status', $v))
            ->when($f['hospital_id'] ?? null, fn ($q, $v) => $q->where('hospital_id', $v))->orderBy('id')->paginate((int) ($f['per_page'] ?? 50));

        return $this->paged($page, $this->one(...));
    }

    public function machine(Machine $machine): JsonResponse
    {
        Gate::authorize('view', $machine);

        return response()->json(['data' => $this->one($machine)]);
    }

    public function fhir(Machine $machine, FhirDevice $fhir): JsonResponse
    {
        Gate::authorize('view', $machine);

        return response()->json($fhir->build($machine), 200, ['Content-Type' => 'application/fhir+json'], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }

    public function hospitals(Request $request, Statistics $statistics): JsonResponse
    {
        $user = $request->user();
        $availability = $statistics->availabilityByHospital(now()->subDays(30), now());
        $hospitals = Hospital::query()->when(! $user->seesAllHospitals(), fn ($q) => $q->whereKey($user->hospital_id))->withCount([
            'machines as standing' => fn ($q) => $q->whereIn('status', MachineStatus::STANDING), 'machines as down' => fn ($q) => $q->where('status', MachineStatus::Down),
        ])->orderBy('id')->get();

        return response()->json(['data' => $hospitals->map(fn (Hospital $h) => [
            ...$h->only('id', 'name', 'province_code', 'city', 'lat', 'lng'), 'standing' => $h->getAttribute('standing'), 'down' => $h->getAttribute('down'),
            'availability_30d' => $availability[$h->id]['rate'] ?? null, 'last_update_at' => $h->last_update_at?->toIso8601String(), 'stale' => $h->isStale(),
        ])]);
    }

    public function incidents(Request $request): JsonResponse
    {
        $f = $request->validate(['status' => ['nullable', Rule::enum(IncidentStatus::class)], 'open' => ['nullable', 'boolean'], 'per_page' => ['nullable', 'integer', 'between:1,100']]);
        $page = Incident::query()->visibleTo($request->user())->when($f['status'] ?? null, fn ($q, $v) => $q->where('status', $v))
            ->when($request->boolean('open'), fn ($q) => $q->open())->latest('first_reported_at')->latest('id')->paginate((int) ($f['per_page'] ?? 50));

        return $this->paged($page, fn (Incident $i) => [
            'ref' => $i->ref, 'machine_id' => $i->machine_id, 'hospital_id' => $i->hospital_id, 'status' => $i->status->value, 'severity' => $i->severity->value, 'symptom' => $i->symptom->value,
            'first_reported_at' => $i->first_reported_at->toIso8601String(), 'verified_at' => $i->verified_at?->toIso8601String(),
        ]);
    }

    /** @param LengthAwarePaginator<int, covariant \Illuminate\Database\Eloquent\Model> $page */
    private function paged(LengthAwarePaginator $page, callable $map): JsonResponse
    {
        return response()->json(['data' => array_map($map, $page->items()), 'meta' => ['page' => $page->currentPage(), 'pages' => $page->lastPage(), 'total' => $page->total()]]);
    }
}
