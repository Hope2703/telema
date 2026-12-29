<?php

namespace App\Http\Controllers;

use App\Enums\IncidentStatus;
use App\Enums\MachineStatus;
use App\Models\Hospital;
use App\Models\Incident;
use App\Models\Machine;
use App\Models\User;
use App\Services\DemoWorld;
use App\Services\IncidentService;
use App\Services\NationalSnapshot;
use App\Services\Qr;
use App\Services\Statistics;
use App\Services\Trends;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

/** Mode présentation. Toutes les routes passent par le middleware « demo ». */
class DemoController
{
    private const TURN = 'demo:histoire';

    public function __construct(private readonly NationalSnapshot $snapshot) {}

    /** La couveuse de l'histoire : la première de l'Hôpital Démo Mosala. */
    private function star(): Machine
    {
        return Machine::query()->where('type', 'incubator')->where('hospital_id', Hospital::query()->where('name', config('telema.demo_hospital'))->value('id'))->orderBy('id')->firstOrFail();
    }

    public function index(Qr $qr, Trends $trends): Response
    {
        $machine = $this->star();

        return Inertia::render('Demo', [
            // Un compte fictif par rôle, pour entrer d'un appui. L'administrateur n'est pas proposé ici.
            'accounts' => collect(['agency', 'manager', 'technician'])->mapWithKeys(fn (string $role) => [$role => User::query()->where('role', $role)->where('email', 'like', '%'.DemoWorld::EMAIL_DOMAIN)->where('is_active', true)->orderBy('id')->value('id')]),
            'trends' => fn () => $trends->build(array_values(Hospital::query()->where('province_code', NationalSnapshot::KINSHASA)->pluck('id')->all())),
            'initial' => $this->snapshot->build(['province' => NationalSnapshot::KINSHASA]), 'definitions' => Statistics::DEFINITIONS,
            'machine' => ['token' => $machine->token, 'code' => $machine->short_code, 'name' => $machine->name, 'hospital_id' => $machine->hospital_id],
            'qr' => $qr->svg($machine->reportUrl()), 'url' => $machine->reportUrl(), 'localUrl' => in_array(parse_url($machine->reportUrl(), PHP_URL_HOST), ['localhost', '127.0.0.1'], true),
        ]);
    }

    public function data(): JsonResponse
    {
        $machine = $this->star();
        $incident = $machine->openIncident()->first();

        // L'histoire se passe à Kinshasa : l'écran y reste.
        return response()->json([...$this->snapshot->build(['province' => NationalSnapshot::KINSHASA]), 'star' => ['status' => $machine->status->value, 'incident' => $incident?->status->value, 'ref' => $incident?->ref]]);
    }

    /** Joue le rôle du responsable ou du technicien, avec les mêmes services et les mêmes règles que l'application. */
    public function step(Request $request, IncidentService $incidents, DemoWorld $world): JsonResponse
    {
        ['step' => $step, 'player' => $player] = $request->validate(['step' => ['required', 'in:prepare,assign,start,repair,verify'], 'player' => ['required', 'uuid']]);
        $this->takeTurn($player);
        $machine = $this->star();
        if ($step === 'prepare') {
            // Le récit part toujours des mêmes données. On n'efface que si un visiteur les a changées.
            if (! $this->ready($machine)) {
                $world->reset();
            }

            return $this->data();
        }

        $incident = $machine->openIncident()->first();
        abort_unless($incident instanceof Incident, 409, 'Aucune panne ouverte : la machine doit d\'abord être signalée.');
        $manager = User::query()->where('role', 'manager')->where('hospital_id', $machine->hospital_id)->orderBy('id')->firstOrFail();
        $technician = User::query()->where('role', 'technician')->where('hospital_id', $machine->hospital_id)->orderBy('id')->firstOrFail();

        // Chaque étape avance jusqu'à son but, même si un visiteur a déjà fait une partie du chemin.
        if ($step === 'assign') {
            if ($incident->status === IncidentStatus::Reported) {
                $incident = $incidents->transition($incident, IncidentStatus::Confirmed, $manager);
            }
            if (in_array($incident->status, [IncidentStatus::Confirmed, IncidentStatus::Reopened], true)) {
                $incidents->transition($incident, IncidentStatus::Assigned, $manager, ['technician' => $technician]);
            }
        } elseif ($step === 'start' && $incident->status === IncidentStatus::Assigned) {
            $incidents->transition($incidents->accept($incident, $technician), IncidentStatus::InProgress, $technician);
        } elseif ($step === 'repair' && $incident->status === IncidentStatus::InProgress) {
            $incidents->annotate($incident, $technician, ['part' => ['name' => 'Fusible 10 A', 'quantity' => 1]]);
            $incidents->transition($incident, IncidentStatus::Repaired, $technician, ['note' => 'Fusible changé, essai d\'une heure sans défaut']);
        } elseif ($step === 'verify' && $incident->status === IncidentStatus::Repaired) {
            $incidents->transition($incident, IncidentStatus::Verified, $manager, ['checklist' => IncidentService::CHECKLIST_KEYS]);
            Cache::forget(self::TURN);
        }

        return $this->data();
    }

    /** Une seule histoire à la fois : tous les visiteurs voient la même carte. Le tour se libère seul après 45 secondes sans geste. */
    private function takeTurn(string $me): void
    {
        Cache::lock(self::TURN.':verrou', 5)->block(3, function () use ($me) {
            abort_if(Cache::get(self::TURN, $me) !== $me, 423, 'Un autre visiteur joue l\'histoire en ce moment. Vous la voyez en direct sur la carte. Réessayez dans une minute.');
            Cache::put(self::TURN, $me, now()->addSeconds(45));
        });
    }

    /** La couveuse de l'histoire est debout, seule de son hôpital, et n'a pas déjà beaucoup servi. */
    private function ready(Machine $star): bool
    {
        $sisters = Machine::query()->where('hospital_id', $star->hospital_id)->where('type', $star->type)->whereIn('status', MachineStatus::STANDING)->count();

        return $star->status === MachineStatus::InService && $sisters === 1 && ! $star->openIncident()->exists()
            && $star->incidents()->where('first_reported_at', '>', now()->subDay())->count() < 2;
    }

    public function reset(DemoWorld $world): JsonResponse
    {
        $world->reset();

        return $this->data();
    }
}
