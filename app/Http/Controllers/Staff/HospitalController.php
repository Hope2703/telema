<?php

namespace App\Http\Controllers\Staff;

use App\Enums\IncidentStatus;
use App\Enums\MachineStatus;
use App\Events\Live;
use App\Models\Alert;
use App\Models\Conflict;
use App\Models\Hospital;
use App\Models\Incident;
use App\Models\Machine;
use App\Services\JournalWriter;
use App\Services\NationalSnapshot;
use App\Services\Statistics;
use App\Services\Trends;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class HospitalController
{
    public function __construct(private readonly Statistics $statistics, private readonly Trends $trends) {}

    /** Accueil du responsable : ce qui attend une décision. */
    public function mine(Request $request): Response
    {
        return $this->page($request->user()->hospital, true);
    }

    public function show(Hospital $hospital): Response
    {
        Gate::authorize('view', $hospital);

        return $this->page($hospital, false);
    }

    private function page(Hospital $hospital, bool $manage): Response
    {
        $incidents = Incident::query()->open()->where('hospital_id', $hospital->id)->with(['machine', 'assignee'])->withCount('reports')->orderBy('first_reported_at')->get();
        $availability = $this->statistics->availabilityByHospital(now()->subDays(30), now(), [$hospital->id])[$hospital->id] ?? ['rate' => null, 'machine_days' => 0];

        return Inertia::render('Hospital', [
            'hospital' => [...$hospital->only('id', 'name', 'city', 'commune'), 'updated_at' => $hospital->last_update_at?->toIso8601String(), 'stale' => $hospital->isStale()],
            'manage' => $manage,
            'figures' => [
                'availability' => $availability,
                'recovery' => $this->statistics->medianRecovery(now()->subDays(90), now(), [$hospital->id]),
            ],
            'definitions' => Statistics::DEFINITIONS,
            'trends' => $this->trends->build([$hospital->id]),
            'machines' => $hospital->machines()->where('status', '!=', MachineStatus::Retired)->orderBy('type')->orderBy('name')->get()
                ->map(fn (Machine $m) => ['id' => $m->id, 'name' => $m->name, 'type' => $m->type->value, 'status' => $m->status->value, 'service' => $m->service]),
            'incidents' => $incidents->map(IncidentController::row(...)),
            'todo' => [
                'confirm' => $incidents->where('status', IncidentStatus::Reported)->count(),
                'assign' => $incidents->whereIn('status', [IncidentStatus::Confirmed, IncidentStatus::Reopened])->count(),
                'verify' => $incidents->where('status', IncidentStatus::Repaired)->count(),
                'conflicts' => Conflict::query()->where('hospital_id', $hospital->id)->whereNull('resolved_at')->count(),
                'maintenance' => $hospital->machines()->where('status', '!=', MachineStatus::Retired)->whereDate('next_maintenance_on', '<', today())->count(),
            ],
            'alerts' => Alert::query()->with(['hospital', 'machine', 'incident'])->where('hospital_id', $hospital->id)->whereNull('resolved_at')
                ->orderByRaw("case level when 'max' then 0 when 'high' then 1 else 2 end")->latest('created_at')->limit(4)->get()->map(NationalSnapshot::alert(...)),
        ]);
    }

    /** « Tout est à jour » : date l'inventaire, pour ne pas griser un hôpital qui va bien. */
    public function confirmInventory(Request $request, JournalWriter $journal): RedirectResponse
    {
        $hospital = $request->user()->hospital;
        $journal->write($hospital, 'inventory_confirmed', $request->user());
        Live::changed($hospital->id, 'inventory_confirmed');

        return back()->with('ok', 'Inventaire confirmé à jour.');
    }
}
