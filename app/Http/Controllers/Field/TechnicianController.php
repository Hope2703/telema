<?php

namespace App\Http\Controllers\Field;

use App\Enums\AlertType;
use App\Enums\IncidentStatus;
use App\Enums\MachineStatus;
use App\Enums\Severity;
use App\Models\Alert;
use App\Models\Incident;
use App\Models\IncidentPart;
use App\Models\Journal;
use App\Models\Machine;
use App\Models\Report;
use App\Models\User;
use App\Services\ClientClock;
use App\Services\FieldActions;
use App\Services\JournalText;
use App\Services\PhotoStore;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

class TechnicianController
{
    public function shell(): View
    {
        return view('field', ['boot' => null]);
    }

    /** Tout ce qu'il faut pour travailler sans réseau : interventions et passeports des machines de l'hôpital. */
    public function data(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $incidents = Incident::query()->visibleTo($user)->open()
            ->where(fn ($q) => $q->where('assigned_to', $user->id)
                ->orWhere(fn ($q) => $q->whereNull('assigned_to')->whereIn('status', [IncidentStatus::Confirmed, IncidentStatus::Reopened])))
            ->with(['machine', 'reports', 'parts', 'alerts' => fn ($q) => $q->whereNull('resolved_at')])->get();

        $rows = $incidents->map(function (Incident $i) use ($user) {
            [$score, $reason] = $this->urgency($i);

            return [
                'ref' => $i->ref, 'machine_id' => $i->machine_id, 'status' => $i->status->value, 'severity' => $i->severity->value, 'symptom' => $i->symptom->value,
                'mine' => $i->assigned_to === $user->id, 'accepted' => $i->accepted_at !== null, 'can_photo' => ! config('telema.showcase'), 'version' => $i->version,
                'since' => $i->first_reported_at->toIso8601String(), 'score' => $score, 'reason' => $reason,
                'comments' => $i->reports->pluck('comment')->filter()->values(),
                'photos' => $i->reports->map(fn (Report $r) => $r->getAttribute('photo_id'))->filter()->values(),
                'reports' => $i->reports->count(),
                'parts' => $i->parts->map(fn (IncidentPart $p) => ['name' => $p->getAttribute('name'), 'quantity' => $p->getAttribute('quantity')]),
                'alerts' => $i->alerts->map(fn (Alert $a) => ['type' => $a->type->value, 'label' => $a->type->label(), 'message' => $a->getAttribute('message'), 'facts' => $a->facts]),
            ];
        })->sortBy([['score', 'desc'], ['since', 'asc']])->values();

        $machines = Machine::query()->visibleTo($user)->orderBy('name')->get();
        $history = Journal::query()->with('incident:id,ref')->whereIn('machine_id', $machines->pluck('id'))
            ->latest('happened_at')->latest('id')->get()->groupBy('machine_id');

        return response()->json([
            'user' => ['name' => $user->name, 'hospital' => $user->hospital?->name],
            'incidents' => $rows,
            'machines' => $machines->map(fn (Machine $m) => [
                'id' => $m->id, 'name' => $m->name, 'type' => $m->type->value, 'typeLabel' => $m->type->label(), 'service' => $m->service, 'status' => $m->status->value,
                'model' => $m->brand.' '.$m->model, 'serial' => $m->serial, 'code' => $m->short_code, 'token' => $m->token, 'watch' => $m->under_watch,
                'next_maintenance' => $m->next_maintenance_on?->toDateString(), 'retired' => $m->status === MachineStatus::Retired,
                'history' => $history->get($m->id, collect())->take(40)->map(fn (Journal $j) => JournalText::line($j))->values(),
            ]),
            'at' => now()->toIso8601String(),
            'reverb' => config('broadcasting.connections.reverb.public'),
            'channel' => 'hospital.'.$user->hospital_id,
        ]);
    }

    /** @return array{0: int, 1: string} */
    private function urgency(Incident $i): array
    {
        $vital = $i->machine->type->isVital();
        $down = $i->severity === Severity::Down;

        return match (true) {
            $i->status === IncidentStatus::Repaired => [0, 'Réparée : le responsable doit vérifier'],
            $i->alerts->contains(fn (Alert $a) => $a->type === AlertType::LastStanding) => [100, 'Aucune autre machine de ce type ne marche dans l\'hôpital'],
            $vital && $down => [80, 'Type vital, à l\'arrêt'],
            $i->machine->under_watch && $down => [60, 'À l\'arrêt, pannes à répétition'],
            $down => [50, 'Machine à l\'arrêt'],
            $vital => [40, 'Type vital, marche encore'],
            default => [20, 'Marche encore'],
        };
    }

    public function action(Request $request, FieldActions $actions, PhotoStore $photos): JsonResponse
    {
        $data = $request->validate([
            'uuid' => ['required', 'uuid'],
            'ref' => ['required', 'string', 'max:12'],
            'action' => ['required', Rule::in(['accept', 'start', 'wait_part', 'repair', 'note', 'part', 'photo'])],
            'base_version' => ['required', 'integer', 'min:0'],
            'note' => ['nullable', 'required_if:action,note', 'string', 'max:1000'],
            'part_name' => ['nullable', 'required_if:action,part', 'string', 'max:120'],
            'part_quantity' => ['nullable', 'integer', 'min:1', 'max:999'],
            'photo' => [config('telema.showcase') ? 'prohibited' : 'nullable', 'required_if:action,photo', 'file', 'max:'.config('telema.photo.max_kb'), 'mimetypes:image/jpeg,image/png,image/webp'],
            'happened_at' => ['nullable', 'date'],
            'client_now' => ['nullable', 'date'],
        ]);
        $incident = Incident::query()->where('ref', $data['ref'])->firstOrFail();
        Gate::authorize('work', $incident);

        $outcome = $actions->apply($incident, $request->user(), [
            'uuid' => $data['uuid'], 'action' => $data['action'], 'base_version' => (int) $data['base_version'], 'note' => $data['note'] ?? null,
            'part' => $data['action'] === 'part' ? ['name' => $data['part_name'], 'quantity' => (int) ($data['part_quantity'] ?? 1)] : null,
            'jpeg' => $request->file('photo') ? $photos->sanitize($request->file('photo')) : null,
        ], ClientClock::resolve($data['happened_at'] ?? null, $data['client_now'] ?? null));

        return response()->json(['outcome' => $outcome, 'ref' => $incident->ref]);
    }
}
