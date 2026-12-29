<?php

namespace App\Http\Controllers\Staff;

use App\Enums\MachineStatus;
use App\Enums\MachineType;
use App\Events\Live;
use App\Models\Incident;
use App\Models\Journal;
use App\Models\Machine;
use App\Services\BusinessRuleException;
use App\Services\FhirDevice;
use App\Services\JournalText;
use App\Services\JournalWriter;
use App\Services\MachineRegistry;
use App\Services\MachineStates;
use App\Services\NationalSnapshot;
use App\Services\Statistics;
use App\Services\Trends;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class MachineController
{
    /** @return array<string, mixed> */
    private static function row(Machine $m): array
    {
        return [
            'id' => $m->id, 'name' => $m->name, 'type' => $m->type->value, 'typeLabel' => $m->type->label(), 'service' => $m->service, 'model' => $m->brand.' '.$m->model,
            'serial' => $m->serial, 'code' => $m->short_code, 'status' => $m->status->value, 'watch' => $m->under_watch,
            'hospital' => $m->relationLoaded('hospital') ? $m->hospital->name : null,
        ];
    }

    public function index(Request $request): Response
    {
        $f = $request->validate([
            'q' => ['nullable', 'string', 'max:80'], 'type' => ['nullable', Rule::enum(MachineType::class)],
            'status' => ['nullable', Rule::in([...array_column(MachineStatus::cases(), 'value'), 'watch'])],
        ]);
        $page = Machine::query()->visibleTo($request->user())->with('hospital')
            ->when($f['type'] ?? null, fn ($q, $t) => $q->where('type', $t))
            ->when(($f['status'] ?? null) === 'watch', fn ($q) => $q->where('under_watch', true))
            ->when(($f['status'] ?? null) && $f['status'] !== 'watch', fn ($q) => $q->where('status', $f['status']))
            ->when($f['q'] ?? null, fn ($q, $s) => $q->where(fn ($q) => $q->whereAny(['name', 'service', 'brand', 'model', 'serial', 'short_code'], 'ilike', "%{$s}%")))
            ->orderByRaw("case status when 'down' then 0 when 'degraded' then 1 when 'in_service' then 2 else 3 end")->orderBy('name')->orderBy('id')
            ->paginate(24)->withQueryString();

        return Inertia::render('Machines', [
            'page' => ['rows' => collect($page->items())->map(self::row(...)), 'current' => $page->currentPage(), 'last' => $page->lastPage(), 'total' => $page->total()],
            'filters' => ['q' => $f['q'] ?? '', 'type' => $f['type'] ?? '', 'status' => $f['status'] ?? ''],
            'types' => NationalSnapshot::types(), 'canManage' => $request->user()->isManager(),
        ]);
    }

    public function create(): Response
    {
        Gate::authorize('create', Machine::class);

        return Inertia::render('MachineForm', ['machine' => null, 'types' => NationalSnapshot::types()]);
    }

    public function store(Request $request, MachineRegistry $registry): RedirectResponse
    {
        Gate::authorize('create', Machine::class);
        $data = $request->validate(MachineRegistry::rules($request->user()->hospital_id));
        $machine = $registry->create($data, $request->user());

        return redirect('/machines/'.$machine->id)->with('ok', 'Machine ajoutée. Imprimez son étiquette pour qu\'on puisse la signaler.');
    }

    public function show(Request $request, Machine $machine, Statistics $statistics, Trends $trends): Response
    {
        Gate::authorize('view', $machine);
        $machine->load('hospital');
        $open = $machine->openIncident()->with(['machine', 'assignee'])->withCount('reports')->first();

        return Inertia::render('Machine', [
            'machine' => [
                ...self::row($machine),
                'commissioned_on' => $machine->commissioned_on?->toDateString(), 'retired_at' => $machine->retired_at?->toIso8601String(), 'retired_reason' => $machine->retired_reason,
                'every' => $machine->maintenance_every_days, 'next_maintenance' => $machine->next_maintenance_on?->toDateString(), 'vital' => $machine->type->isVital(),
            ],
            'reportUrl' => $request->user()->isManager() ? $machine->reportUrl() : null,
            'canManage' => Gate::allows('update', $machine),
            'open' => $open ? IncidentController::row($open) : null,
            'availability' => $statistics->availabilityOfMachine($machine->id, now()->subDays(180), now()),
            'incidents' => $machine->incidents()->count(),
            'lifeline' => $trends->lifeline($machine->id),
            'life' => Journal::query()->where('machine_id', $machine->id)->with('incident:id,ref')->latest('happened_at')->latest('id')->limit(200)->get()->map(fn (Journal $j) => JournalText::line($j)),
        ]);
    }

    public function edit(Machine $machine): Response
    {
        Gate::authorize('update', $machine);

        return Inertia::render('MachineForm', [
            'machine' => [...$machine->only('id', 'name', 'brand', 'model', 'serial', 'service', 'maintenance_every_days'), 'type' => $machine->type->value,
                'commissioned_on' => $machine->commissioned_on?->toDateString(), 'next_maintenance_on' => $machine->next_maintenance_on?->toDateString()],
            'types' => NationalSnapshot::types(),
        ]);
    }

    public function update(Request $request, Machine $machine, MachineRegistry $registry): RedirectResponse
    {
        Gate::authorize('update', $machine);
        $registry->update($machine, $request->validate(MachineRegistry::rules($machine->hospital_id, $machine->id)), $request->user());

        return redirect('/machines/'.$machine->id)->with('ok', 'Fiche enregistrée.');
    }

    public function retire(Request $request, Machine $machine, JournalWriter $journal, MachineStates $states): RedirectResponse
    {
        Gate::authorize('update', $machine);
        $data = $request->validate(['reason' => ['required', 'string', 'max:250']]);
        DB::transaction(function () use ($machine, $data, $journal, $states, $request) {
            $machine = Machine::query()->lockForUpdate()->findOrFail($machine->id);
            if ($machine->status === MachineStatus::Retired) {
                return;
            }
            if (Incident::query()->open()->where('machine_id', $machine->id)->exists()) {
                throw new BusinessRuleException('Une panne est ouverte. Rejetez-la ou terminez-la avant de réformer la machine.', 'open');
            }
            $states->set($machine, MachineStatus::Retired);
            $machine->update(['retired_at' => now(), 'retired_reason' => $data['reason'], 'next_maintenance_on' => null, 'under_watch' => false]);
            $journal->write($machine, 'retired', $request->user(), data: $data);
            Live::changed($machine->hospital_id, 'retired');
        });

        return back()->with('ok', 'Machine réformée. Son histoire est conservée.');
    }

    public function fhir(Machine $machine, FhirDevice $fhir): JsonResponse
    {
        Gate::authorize('view', $machine);

        return response()->json($fhir->build($machine), 200, [
            'Content-Type' => 'application/fhir+json', 'Content-Disposition' => 'attachment; filename="device-'.$machine->short_code.'.json"',
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }
}
