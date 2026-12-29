<?php

namespace App\Services;

use App\Enums\AlertType;
use App\Enums\IncidentStatus;
use App\Enums\MachineStatus;
use App\Enums\MachineType;
use App\Enums\Severity;
use App\Models\Alert;
use App\Models\Hospital;
use App\Models\Incident;
use App\Models\Journal;
use App\Models\Machine;
use Collator;

/** Tout ce que montre le grand écran, en une seule lecture. */
class NationalSnapshot
{
    public const KINSHASA = 'CD-KN';

    public function __construct(private readonly Statistics $statistics) {}

    /**
     * @param  array{province?: ?string, type?: ?string, state?: ?string}  $filters
     * @return array<string, mixed>
     */
    public function build(array $filters = []): array
    {
        $type = MachineType::tryFrom($filters['type'] ?? '');
        $hospitals = Hospital::query()
            ->when($filters['province'] ?? null, fn ($q, $p) => $q->where('province_code', $p))
            ->with(['machines' => fn ($q) => $q->where('status', '!=', MachineStatus::Retired)
                ->when($type, fn ($q) => $q->where('type', $type))->orderBy('id')])
            ->orderBy('name')->get();
        $incidents = Incident::query()->open()->with('machine:id,type')
            ->when($type, fn ($q) => $q->whereHas('machine', fn ($q) => $q->where('type', $type)))->get()->groupBy('hospital_id');
        $availability = $this->statistics->availabilityByHospital(now()->subDays(30), now(), null, $type?->value);

        $rows = $hospitals->map(function (Hospital $h) use ($incidents, $availability) {
            $open = $incidents->get($h->id, collect());
            $vital = $open->filter(fn (Incident $i) => $i->severity === Severity::Down && $i->machine->type->isVital())->count();
            $count = fn (MachineStatus $s) => $h->machines->where('status', $s)->count();
            $down = $count(MachineStatus::Down);
            $worst = $h->machines->sortBy(fn (Machine $m) => match (true) {
                $m->status === MachineStatus::Down && $m->type->isVital() => 0,
                $m->status === MachineStatus::Down => 1,
                $m->status === MachineStatus::Degraded => 2,
                default => 3,
            })->first();

            return [
                'id' => $h->id, 'name' => $h->name, 'city' => $h->city, 'commune' => $h->commune, 'province' => $h->province_code, 'lat' => $h->lat, 'lng' => $h->lng,
                'standing' => $count(MachineStatus::InService) + $count(MachineStatus::Degraded),
                'degraded' => $count(MachineStatus::Degraded),
                'down' => $down,
                'total' => $h->machines->count(),
                'open' => $open->count(),
                'vital' => $vital,
                'state' => $vital ? 'vital' : ($down ? 'down' : 'ok'),
                'icon' => $worst ? ['type' => $worst->type->value, 'status' => $worst->status->value] : null,
                'availability' => $availability[$h->id]['rate'] ?? null,
                'updated_at' => $h->last_update_at?->toIso8601String(),
                'stale' => $h->isStale(),
                'machines' => $h->machines->map(fn (Machine $m) => ['id' => $m->id, 'type' => $m->type->value, 'name' => $m->name, 'status' => $m->status->value])->values(),
            ];
        });
        if ($state = $filters['state'] ?? null) {
            $rows = $rows->filter(fn (array $r) => match ($state) {
                'stale' => $r['stale'],
                'vital' => $r['vital'] > 0,
                'down' => $r['down'] > 0,
                'ok' => $r['down'] === 0 && ! $r['stale'],
                default => true,
            });
        }
        $rows = $rows->values();
        $ids = $rows->pluck('id')->all();
        $recovery = $this->statistics->medianRecovery(now()->subDays(90), now(), $ids, $type?->value);

        return [
            'figures' => [
                'standing' => $rows->sum('standing'),
                'down' => $rows->sum('down'),
                'vital' => $rows->sum('vital'),
                'recovery_hours' => $recovery['hours'],
                'recovery_count' => $recovery['count'],
            ],
            'hospitals' => $rows,
            'alerts' => Alert::query()->with(['hospital:id,name,lat,lng', 'machine:id,name,type', 'incident:id,ref'])->whereNull('resolved_at')
                ->whereIn('type', [AlertType::LastStanding, AlertType::EscalationAgency])->whereIn('hospital_id', $ids)
                ->latest('created_at')->limit(5)->get()->map(self::alert(...)),
            'feed' => Journal::query()->with(['hospital:id,name', 'machine:id,name,type'])->whereIn('hospital_id', $ids)
                ->when($type, fn ($q) => $q->whereHas('machine', fn ($q) => $q->where('type', $type)))
                ->whereNotIn('type', ['maintenance', 'updated', 'created'])
                ->latest('happened_at')->latest('id')->limit(20)->get()->map(fn (Journal $j) => [
                    'id' => $j->id, 'text' => JournalText::line($j, public: true)['text'], 'to' => $j->to_status, 'type' => $j->type,
                    'hospital' => $j->hospital->name, 'hospital_id' => $j->hospital_id,
                    'machine' => $j->machine?->name, 'at' => $j->happened_at->toIso8601String(),
                ]),
            // Regarder une ville ne doit jamais cacher une urgence ailleurs.
            'elsewhere' => Alert::query()->whereNull('resolved_at')->where('type', AlertType::LastStanding)->whereNotIn('hospital_id', $ids)->count(),
            'zones' => self::zones(),
            'at' => now()->toIso8601String(),
        ];
    }

    /** @return array{kinshasa: array{hospitals: int, down: int}, country: array{hospitals: int, down: int}} */
    private static function zones(): array
    {
        $count = fn (bool $kin) => [
            'hospitals' => Hospital::query()->when($kin, fn ($q) => $q->where('province_code', self::KINSHASA))->count(),
            'down' => Machine::query()->where('status', MachineStatus::Down)->when($kin, fn ($q) => $q->whereHas('hospital', fn ($q) => $q->where('province_code', self::KINSHASA)))->count(),
        ];

        return ['kinshasa' => $count(true), 'country' => $count(false)];
    }

    /** @return list<string> les 24 communes de Kinshasa */
    public static function communes(): array
    {
        $geo = json_decode((string) file_get_contents(resource_path('geo/communes.geojson')), true);

        return array_map(fn (array $f) => $f['properties']['name'], $geo['features']);
    }

    /** @return array<string, mixed> */
    public static function alert(Alert $a): array
    {
        return [
            'id' => $a->id, 'type' => $a->type->value, 'label' => $a->type->label(), 'level' => $a->level, 'message' => $a->message, 'facts' => $a->facts,
            'hospital' => $a->hospital->only('id', 'name'), 'machine' => $a->machine ? ['name' => $a->machine->name, 'type' => $a->machine->type->value] : null,
            'ref' => $a->incident?->ref, 'at' => $a->created_at->toIso8601String(), 'resolved_at' => $a->resolved_at?->toIso8601String(),
        ];
    }

    /** @return list<array{value: string, label: string}> */
    public static function provinces(): array
    {
        /** @var array<string, string> $names */
        $names = json_decode((string) file_get_contents(resource_path('geo/provinces.json')), true);
        (new Collator('fr'))->asort($names);

        return array_map(fn (string $value, string $label) => compact('value', 'label'), array_keys($names), array_values($names));
    }

    /** @return list<array{value: string, label: string, vital: bool}> */
    public static function types(): array
    {
        return array_map(fn (MachineType $t) => ['value' => $t->value, 'label' => $t->label(), 'vital' => $t->isVital()], MachineType::cases());
    }

    /** @return list<array{value: string, label: string}> */
    public static function statuses(): array
    {
        return array_map(fn (IncidentStatus $s) => ['value' => $s->value, 'label' => $s->label()], IncidentStatus::cases());
    }
}
