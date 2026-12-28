<?php

namespace App\Http\Controllers\Staff;

use App\Enums\IncidentStatus;
use App\Enums\Role;
use App\Models\Alert;
use App\Models\Conflict;
use App\Models\Incident;
use App\Models\IncidentPart;
use App\Models\Journal;
use App\Models\Report;
use App\Models\User;
use App\Services\FieldActions;
use App\Services\IncidentService;
use App\Services\JournalText;
use App\Services\NationalSnapshot;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class IncidentController
{
    /** @return array<string, mixed> */
    public static function row(Incident $i): array
    {
        return [
            'ref' => $i->ref, 'status' => $i->status->value, 'statusLabel' => $i->status->label(), 'severity' => $i->severity->value,
            'symptom' => $i->symptom->label(), 'since' => $i->first_reported_at->toIso8601String(), 'closed_at' => $i->closed_at?->toIso8601String(),
            'machine' => ['id' => $i->machine->id, 'name' => $i->machine->name, 'type' => $i->machine->type->value, 'status' => $i->machine->status->value, 'service' => $i->machine->service, 'vital' => $i->machine->type->isVital()],
            'assignee' => $i->assignee?->name, 'reports' => $i->getAttribute('reports_count'),
            'hospital' => $i->relationLoaded('hospital') ? $i->hospital->name : null,
        ];
    }

    public function index(Request $request): Response
    {
        $f = $request->validate([
            'state' => ['nullable', Rule::in(['open', 'closed', ...array_column(IncidentStatus::cases(), 'value')])],
            'type' => ['nullable', 'string', 'max:30'],
            'q' => ['nullable', 'string', 'max:80'],
        ]);
        $state = $f['state'] ?? 'open';
        $page = Incident::query()->visibleTo($request->user())->with(['machine', 'assignee', 'hospital'])->withCount('reports')
            ->when($state === 'open', fn ($q) => $q->open())
            ->when($state === 'closed', fn ($q) => $q->whereIn('status', IncidentStatus::CLOSED))
            ->when(! in_array($state, ['open', 'closed'], true), fn ($q) => $q->where('status', $state))
            ->when($f['type'] ?? null, fn ($q, $t) => $q->whereHas('machine', fn ($q) => $q->where('type', $t)))
            ->when($f['q'] ?? null, fn ($q, $s) => $q->where(fn ($q) => $q->where('ref', 'ilike', "%{$s}%")
                ->orWhereHas('machine', fn ($q) => $q->where('name', 'ilike', "%{$s}%")->orWhere('service', 'ilike', "%{$s}%"))))
            ->latest('first_reported_at')->paginate(20)->withQueryString();

        return Inertia::render('Incidents', [
            'page' => ['rows' => collect($page->items())->map(self::row(...)), 'current' => $page->currentPage(), 'last' => $page->lastPage(), 'total' => $page->total()],
            'filters' => ['state' => $state, 'type' => $f['type'] ?? '', 'q' => $f['q'] ?? ''],
            'types' => NationalSnapshot::types(), 'statuses' => NationalSnapshot::statuses(),
        ]);
    }

    public function show(Request $request, Incident $incident): Response
    {
        Gate::authorize('view', $incident);
        $user = $request->user();
        $incident->load(['machine', 'hospital', 'assignee', 'reports', 'parts', 'alerts.hospital', 'alerts.machine', 'alerts.incident', 'conflicts.user'])->loadCount('reports');

        return Inertia::render('Incident', [
            'incident' => [
                ...self::row($incident),
                'rejected_reason' => $incident->getAttribute('rejected_reason'),
                'accepted' => $incident->accepted_at !== null,
                'model' => $incident->machine->brand.' '.$incident->machine->model,
                'next' => $user->isManager() ? array_values(array_map(fn (IncidentStatus $s) => $s->value, array_filter($incident->status->next(), fn (IncidentStatus $s) => $s->isManagerOnly()))) : [],
            ],
            'reports' => $incident->reports->sortBy('reported_at')->values()->map(fn (Report $r) => [
                'severity' => $r->severity->label(), 'symptom' => $r->symptom->label(), 'comment' => $r->getAttribute('comment'), 'photo' => $r->getAttribute('photo_id'),
                'at' => $r->reported_at->toIso8601String(), 'received_at' => $r->getAttribute('received_at')->toIso8601String(),
            ]),
            'parts' => $incident->parts->map(fn (IncidentPart $p) => ['name' => $p->getAttribute('name'), 'quantity' => $p->getAttribute('quantity')]),
            'journal' => $incident->journal()->with('incident:id,ref')->latest('happened_at')->latest('id')->get()->map(fn (Journal $j) => JournalText::line($j)),
            'alerts' => $incident->alerts->map(fn (Alert $a) => NationalSnapshot::alert($a)),
            'conflicts' => $incident->conflicts->whereNull('resolved_at')->values()->map(fn (Conflict $c) => [
                'id' => $c->id, 'by' => $c->user->name, 'submitted' => $c->submitted_status->label(), 'current' => $incident->status->label(), 'note' => $c->getAttribute('note'), 'at' => $c->happened_at->toIso8601String(),
            ]),
            'technicians' => $user->isManager() ? User::query()->where('hospital_id', $incident->hospital_id)->where('role', Role::Technician)->where('is_active', true)
                ->withCount(['assigned as load' => fn ($q) => $q->whereNotIn('status', [...IncidentStatus::CLOSED, 'repaired'])])->orderBy('name')->get()
                ->map(fn (User $u) => ['value' => (string) $u->id, 'label' => $u->name, 'hint' => $u->getAttribute('load').' en cours']) : [],
            'checklist' => IncidentService::CHECKLIST,
            'shareUrl' => url('/suivi/'.$incident->ref),
        ]);
    }

    public function transition(Request $request, Incident $incident, IncidentService $service): RedirectResponse
    {
        Gate::authorize('manage', $incident);
        $data = $request->validate([
            'to' => ['required', Rule::enum(IncidentStatus::class)],
            'technician_id' => ['nullable', 'integer'],
            'reason' => ['nullable', 'string', 'max:250'],
            'note' => ['nullable', 'string', 'max:1000'],
            'checklist' => ['nullable', 'array'],
            'checklist.*' => ['string', Rule::in(IncidentService::CHECKLIST_KEYS)],
        ]);
        $to = IncidentStatus::from($data['to']);
        abort_unless($to->isManagerOnly(), 403, 'Cette action revient au technicien.');
        $payload = array_filter([
            'technician' => isset($data['technician_id']) ? User::query()->where('hospital_id', $incident->hospital_id)->find($data['technician_id']) : null,
            'reason' => $data['reason'] ?? null, 'note' => $data['note'] ?? null, 'checklist' => $data['checklist'] ?? null,
        ]);

        // « Confirmer et assigner » : deux étapes du journal en un seul geste.
        if ($to === IncidentStatus::Assigned && $incident->status === IncidentStatus::Reported) {
            $incident = $service->transition($incident, IncidentStatus::Confirmed, $request->user());
        }
        $service->transition($incident, $to, $request->user(), $payload);

        return back()->with('ok', 'Panne : '.mb_strtolower($to->label()).'.');
    }

    public function note(Request $request, Incident $incident, IncidentService $service): RedirectResponse
    {
        Gate::authorize('manage', $incident);
        $data = $request->validate(['note' => ['required', 'string', 'max:1000']]);
        $service->annotate($incident, $request->user(), $data);

        return back()->with('ok', 'Note ajoutée.');
    }

    public function resolve(Request $request, Conflict $conflict, FieldActions $actions): RedirectResponse
    {
        Gate::authorize('manage', $conflict->incident);
        $data = $request->validate(['keep' => ['required', 'in:field,server']]);
        $actions->resolve($conflict, $request->user(), $data['keep'] === 'field');

        return back()->with('ok', 'Choix enregistré. Les deux versions restent dans le journal.');
    }
}
