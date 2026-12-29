<?php

namespace App\Http\Controllers\Field;

use App\Enums\MachineStatus;
use App\Enums\Severity;
use App\Enums\Symptom;
use App\Models\Incident;
use App\Models\Journal;
use App\Models\Machine;
use App\Services\ClientClock;
use App\Services\IncidentService;
use App\Services\JournalText;
use App\Services\ReportInput;
use App\Services\Settings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

/** Parcours sans compte : scanner, signaler, suivre. Rien ici ne dépend d'une session. */
class PublicController
{
    /** Coquille vide, gardée par le service worker pour ouvrir l'application sans réseau. */
    public function shell(): View
    {
        return view('field', ['boot' => null]);
    }

    public function machine(string $token): View
    {
        return view('field', ['boot' => ['machine' => $this->card(Machine::query()->where('token', $token)->firstOrFail())]]);
    }

    public function machineJson(string $token): JsonResponse
    {
        return response()->json($this->card(Machine::query()->where('token', $token)->firstOrFail()));
    }

    /** Démonstration : une couveuse à essayer, sans étiquette imprimée. */
    public function sample(): JsonResponse
    {
        $m = Machine::query()->where('type', 'incubator')->where('status', 'in_service')->orderBy('id')->firstOrFail();

        return response()->json(['token' => $m->token, 'code' => $m->short_code, 'name' => $m->name]);
    }

    public function code(string $code): RedirectResponse
    {
        return redirect('/m/'.$this->byCode($code)->token);
    }

    public function codeJson(string $code): JsonResponse
    {
        return response()->json($this->card($this->byCode($code)));
    }

    public function store(Request $request, IncidentService $incidents): JsonResponse
    {
        $data = $request->validate([
            'uuid' => ['required', 'uuid'],
            'token' => ['required_without:code', 'nullable', 'string', 'max:40'],
            'code' => ['required_without:token', 'nullable', 'string', 'max:12'],
            'severity' => ['required', Rule::enum(Severity::class)],
            'symptom' => ['required', Rule::enum(Symptom::class)],
            'comment' => ['nullable', 'string', 'max:500'],
            'device_id' => ['nullable', 'uuid'],
            'locale' => ['nullable', 'in:fr,ln'],
            'happened_at' => ['nullable', 'date'],
            'client_now' => ['nullable', 'date'],
            // En ligne, un inconnu ne peut pas publier d'image que d'autres visiteurs verraient.
            'photo' => [config('telema.showcase') ? 'prohibited' : 'nullable', 'file', 'max:'.config('telema.photo.max_kb'), 'mimetypes:image/jpeg,image/png,image/webp'],
        ]);
        $machine = ($data['token'] ?? null)
            ? Machine::query()->where('token', $data['token'])->firstOrFail()
            : $this->byCode($data['code']);

        $result = $incidents->report($machine, new ReportInput(
            clientUuid: $data['uuid'],
            severity: Severity::from($data['severity']),
            symptom: Symptom::from($data['symptom']),
            reportedAt: ClientClock::resolve($data['happened_at'] ?? null, $data['client_now'] ?? null),
            deviceId: $data['device_id'] ?? null,
            comment: $data['comment'] ?? null,
            photo: $request->file('photo'),
            locale: $data['locale'] ?? 'fr',
        ));

        return response()->json([
            'outcome' => $result['outcome'],
            'ref' => $result['incident']->ref,
            'machine' => $machine->name,
        ], $result['outcome'] === 'created' ? 201 : 200);
    }

    public function tracking(string $ref): View
    {
        return view('field', ['boot' => ['tracking' => $this->progress($this->byRef($ref))]]);
    }

    public function trackingJson(string $ref): JsonResponse
    {
        return response()->json($this->progress($this->byRef($ref)));
    }

    private function byRef(string $ref): Incident
    {
        return Incident::query()->with(['machine', 'hospital'])->where('ref', mb_strtoupper($ref))->firstOrFail();
    }

    private function byCode(string $code): Machine
    {
        return Machine::query()->where('short_code', mb_strtoupper(preg_replace('/[^a-z0-9]/i', '', $code) ?? ''))->firstOrFail();
    }

    /**
     * Fiche publique minimale.
     *
     * @return array<string, mixed>
     */
    private function card(Machine $machine): array
    {
        $open = $machine->openIncident()->withCount('reports')->first();

        return [
            'token' => $machine->token,
            'code' => $machine->short_code,
            'name' => $machine->name,
            'type' => $machine->type->value,
            'typeLabel' => $machine->type->label(),
            'service' => $machine->service,
            'hospital' => $machine->hospital->name,
            'status' => $machine->status->value,
            'retired' => $machine->status === MachineStatus::Retired,
            'symptoms' => array_map(fn (Symptom $s) => $s->value, $machine->type->symptoms()),
            'open' => $open ? ['since' => $open->first_reported_at->toIso8601String(), 'reports' => $open->getAttribute('reports_count')] : null,
            'photos' => ! config('telema.showcase'),
            'emergency' => Settings::get('emergency_phone') ?: null,
        ];
    }

    /** @return array<string, mixed> */
    private function progress(Incident $incident): array
    {
        return [
            'ref' => $incident->ref,
            'machine' => ['name' => $incident->machine->name, 'type' => $incident->machine->type->value, 'status' => $incident->machine->status->value, 'service' => $incident->machine->service],
            'hospital' => $incident->hospital->name,
            'status' => $incident->status->value,
            'label' => $incident->status->label(),
            'reports' => $incident->reports()->count(),
            'since' => $incident->first_reported_at->toIso8601String(),
            'steps' => $incident->journal()->whereIn('type', ['reported', 'confirmation', 'worsened', 'accepted', 'transition', 'forced'])
                ->orderBy('happened_at')->orderBy('id')->get()->map(fn (Journal $j) => JournalText::line($j, public: true)),
            'reverb' => config('broadcasting.connections.reverb.public'),
        ];
    }
}
