<?php

namespace App\Services;

use App\Enums\AlertType;
use App\Enums\IncidentStatus;
use App\Enums\MachineType;
use App\Enums\Symptom;
use App\Models\Machine;
use App\Models\Setting;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Random\Engine\Mt19937;
use Random\Randomizer;

/** Jeu de données fictif, toujours identique : mêmes hôpitaux, machines, codes et pannes. */
class DemoWorld
{
    private const TABLES = [
        'account_requests', 'personal_access_tokens', 'notifications', 'settings', 'imports', 'maintenances', 'alerts', 'incident_parts', 'conflicts',
        'journal', 'reports', 'photos', 'incidents', 'machine_states', 'machines', 'users', 'hospitals', 'jobs', 'failed_jobs',
    ];

    private const HOSPITALS = [
        ['Hôpital Démo Mosala', 'CD-KN', 'Kinshasa', -4.3420, 15.3080, ['incubator' => 3, 'oxygen_concentrator' => 2, 'monitor' => 3, 'ultrasound' => 1, 'autoclave' => 1, 'vaccine_fridge' => 1, 'xray' => 1, 'generator' => 1]],
        ['Hôpital Démo Lisanga', 'CD-KN', 'Kinshasa', -4.4010, 15.3720, ['incubator' => 2, 'oxygen_concentrator' => 2, 'monitor' => 2, 'ultrasound' => 1, 'autoclave' => 1, 'vaccine_fridge' => 1, 'generator' => 1]],
        ['Hôpital Démo Bolamu', 'CD-BC', 'Matadi', -5.8200, 13.4700, ['incubator' => 1, 'oxygen_concentrator' => 1, 'monitor' => 1, 'autoclave' => 1, 'vaccine_fridge' => 1, 'generator' => 1]],
        ['Hôpital Démo Elikya', 'CD-HK', 'Lubumbashi', -11.6600, 27.4800, ['incubator' => 2, 'oxygen_concentrator' => 1, 'monitor' => 2, 'ultrasound' => 1, 'autoclave' => 1, 'vaccine_fridge' => 1, 'xray' => 1, 'generator' => 1]],
        ['Hôpital Démo Kimya', 'CD-NK', 'Goma', -1.6700, 29.2200, ['incubator' => 1, 'oxygen_concentrator' => 2, 'monitor' => 1, 'ultrasound' => 1, 'vaccine_fridge' => 1, 'generator' => 1]],
        ['Hôpital Démo Libota', 'CD-TO', 'Kisangani', 0.5200, 25.2000, ['incubator' => 1, 'oxygen_concentrator' => 1, 'monitor' => 1, 'autoclave' => 1, 'vaccine_fridge' => 1, 'generator' => 1]],
        ['Hôpital Démo Mwinda', 'CD-KE', 'Mbuji-Mayi', -6.1400, 23.6000, ['incubator' => 1, 'oxygen_concentrator' => 1, 'monitor' => 1, 'ultrasound' => 1, 'generator' => 1]],
        ['Hôpital Démo Bosembo', 'CD-SK', 'Bukavu', -2.5000, 28.8600, ['incubator' => 1, 'oxygen_concentrator' => 1, 'vaccine_fridge' => 1, 'generator' => 1]],
        ['Hôpital Démo Boboto', 'CD-KN', 'Kinshasa', -4.3720, 15.2450, ['oxygen_concentrator' => 2, 'monitor' => 2, 'ultrasound' => 1, 'autoclave' => 1, 'vaccine_fridge' => 1, 'generator' => 1]],
        ['Hôpital Démo Nzela', 'CD-KN', 'Kinshasa', -4.4450, 15.2750, ['oxygen_concentrator' => 1, 'monitor' => 1, 'vaccine_fridge' => 1, 'generator' => 1]],
        ['Hôpital Démo Elonga', 'CD-KN', 'Kinshasa', -4.3520, 15.3450, ['oxygen_concentrator' => 1, 'monitor' => 2, 'autoclave' => 1, 'xray' => 1, 'generator' => 1]],
        ['Hôpital Démo Ntongo', 'CD-KN', 'Kinshasa', -4.3850, 15.4800, ['incubator' => 1, 'oxygen_concentrator' => 1, 'monitor' => 1, 'vaccine_fridge' => 1, 'generator' => 1]],
    ];

    // Commune réelle du point choisi ; l'hôpital, lui, est inventé.
    private const COMMUNES = [0 => 'Kasa-Vubu', 1 => 'N\'djili', 8 => 'Ngaliema', 9 => 'Mont-Ngafula', 10 => 'Limete', 11 => 'Nsele'];

    public const EMAIL_DOMAIN = '@demo.telema.test';

    public const ADMIN = 'admin'.self::EMAIL_DOMAIN;

    // Marques inventées. Service et fréquence de maintenance par type.
    private const CATALOG = [
        'incubator' => ['Mwana', ['MW-200', 'MW-300'], 'Néonatologie', 90],
        'oxygen_concentrator' => ['Mopepe', ['O2-5L', 'O2-10L'], 'Pédiatrie', 60],
        'monitor' => ['Motema', ['MT-12', 'MT-15'], 'Réanimation', 180],
        'ultrasound' => ['Ndenge', ['ND-7'], 'Maternité', 180],
        'autoclave' => ['Peto', ['PT-80'], 'Stérilisation', 90],
        'vaccine_fridge' => ['Malili', ['ML-120'], 'Vaccination', 90],
        'xray' => ['Elilingi', ['EL-4'], 'Imagerie', 180],
        'generator' => ['Moto', ['GE-40', 'GE-60'], 'Énergie', 60],
    ];

    private const MANAGERS = ['Grâce', 'Dieudonné', 'Chantal', 'Patrick', 'Esther', 'Serge', 'Nadine', 'Joël', 'Sarah', 'Fiston', 'Divine', 'Olivier'];

    // Nom, puis rang de l'hôpital.
    private const TECHNICIANS = [['Béni', 0], ['Rachel', 0], ['Trésor', 1], ['Junior', 2], ['Merveille', 3], ['Héritier', 3], ['Plamedi', 4], ['Christian', 5], ['Ruth', 6], ['Aimé', 7], ['Gloire', 8], ['Exaucé', 9], ['Naomie', 10], ['Cédric', 11]];

    private Randomizer $random;

    private Carbon $now;

    /** @var array<string, list<array<string, mixed>>> */
    private array $rows = [];

    private int $machineId = 0;

    private int $incidentId = 0;

    /** Refuse d'effacer une base réelle : seule une base vide ou déjà créée ici peut être remise à zéro. */
    public function reset(): void
    {
        if (! config('telema.demo_mode')) {
            throw new BusinessRuleException('Le mode démonstration est coupé.', 'demo_off');
        }
        $isDemo = Setting::query()->whereKey('demo_world')->exists();
        if (! $isDemo && DB::table('hospitals')->exists()) {
            throw new BusinessRuleException('Cette base contient des données qui ne viennent pas de la démonstration. Rien n\'a été effacé.', 'not_demo');
        }

        DB::transaction(function () {
            DB::statement("select pg_advisory_xact_lock(hashtext('telema-demo-reset'))");
            DB::statement('truncate table '.implode(',', self::TABLES).' restart identity cascade');
            $this->build();
        });
        // Efface aussi les photos envoyées par les visiteurs.
        Storage::disk('local')->deleteDirectory('photos');
        app()->forgetScopedInstances();
    }

    private function build(): void
    {
        $this->random = new Randomizer(new Mt19937(1960));
        $this->now = now()->startOfMinute();
        $this->rows = [];
        $this->machineId = $this->incidentId = 0;
        $start = $this->now->copy()->subMonths(6);

        foreach (self::HOSPITALS as $i => [$name, $province, $city, $lat, $lng]) {
            $this->rows['hospitals'][] = [
                'id' => $i + 1, 'name' => $name, 'province_code' => $province, 'city' => $city, 'commune' => self::COMMUNES[$i] ?? null, 'lat' => $lat, 'lng' => $lng,
                'phone' => sprintf('+243 000 000 %03d', 100 + $i),
                // Le dernier hôpital se tait depuis 12 jours : la vue nationale doit le griser.
                'last_update_at' => $i === 7 ? $this->now->copy()->subDays(12) : $this->now->copy()->subHours(2 + $i),
                'created_at' => $start, 'updated_at' => $start,
            ];
        }
        $this->rows['users'] = $this->accounts($this->now);

        foreach (self::HOSPITALS as $h => [, , , , , $fleet]) {
            foreach ($fleet as $type => $count) {
                for ($n = 1; $n <= $count; $n++) {
                    $this->machine($h + 1, MachineType::from($type), $n, $count, $start);
                }
            }
        }

        // Les tables citées par les autres passent d'abord.
        foreach (['hospitals', 'users', 'machines', 'machine_states', 'incidents', 'reports', 'journal', 'alerts', 'maintenances'] as $table) {
            foreach (array_chunk($this->rows[$table], 200) as $chunk) {
                DB::table($table)->insert($chunk);
            }
        }
        foreach (['hospitals', 'users', 'machines', 'incidents'] as $table) {
            DB::statement("select setval(pg_get_serial_sequence('{$table}','id'), (select max(id) from {$table}))");
        }
        DB::table('account_requests')->insert(array_map(fn (array $r) => [...$r, 'status' => 'pending', 'created_at' => $this->now, 'updated_at' => $this->now], [
            ['name' => 'Miriam Démo', 'email' => 'miriam@exemple.test', 'phone' => '+243 000 000 201', 'role' => 'technician', 'hospital_id' => 11, 'hospital_name' => null, 'message' => 'Je remplace Naomie à partir de lundi.'],
            ['name' => 'Jonathan Démo', 'email' => 'jonathan@exemple.test', 'phone' => null, 'role' => 'manager', 'hospital_id' => null, 'hospital_name' => 'Centre Démo Kitoko, Masina', 'message' => 'Nous voulons rejoindre la démonstration.'],
        ]));
        DB::table('settings')->insert(['key' => 'demo_world', 'value' => 'true']);
        DB::table('settings')->insert(['key' => 'emergency_phone', 'value' => json_encode('+243 000 000 000')]);
    }

    /** @return list<array<string, mixed>> les 28 comptes de test : un administrateur, l'agence, un responsable par hôpital, quatorze techniciens */
    private function accounts(Carbon $now): array
    {
        $password = Hash::make(config('telema.demo_password'));
        $list = [['Agence Démo', 'agence', 'agency', null]];
        foreach (self::MANAGERS as $i => $first) {
            $list[] = ["{$first} Démo", 'responsable'.($i + 1), 'manager', $i + 1];
        }
        foreach (self::TECHNICIANS as $i => [$first, $hospital]) {
            $list[] = ["{$first} Démo", 'technicien'.($i + 1), 'technician', $hospital + 1];
        }
        $list[] = ['Admin Démo', 'admin', 'admin', null];

        return array_map(fn (int $i, array $a) => [
            'id' => $i + 1, 'name' => $a[0], 'email' => $a[1].self::EMAIL_DOMAIN, 'password' => $password, 'role' => $a[2], 'hospital_id' => $a[3],
            'phone' => sprintf('+243 000 000 %03d', $i + 1), 'is_active' => true, 'created_at' => $now, 'updated_at' => $now,
        ], array_keys($list), $list);
    }

    /** Remet les comptes de test sans toucher aux hôpitaux, aux machines ni aux autres comptes. */
    public function restoreAccounts(): int
    {
        if (! config('telema.demo_mode') || ! Setting::query()->whereKey('demo_world')->exists()) {
            throw new BusinessRuleException('Les comptes de test n\'existent que dans la base de démonstration.', 'not_demo');
        }
        $rows = array_map(fn (array $row) => array_diff_key($row, ['id' => 0]), $this->accounts(now()));

        return DB::table('users')->upsert($rows, ['email'], ['name', 'password', 'role', 'hospital_id', 'phone', 'is_active', 'updated_at']);
    }

    private function machine(int $hospital, MachineType $type, int $n, int $count, Carbon $start): void
    {
        $id = ++$this->machineId;
        [$brand, $models, $service, $every] = self::CATALOG[$type->value];
        $key = "{$hospital}.{$type->value}.{$n}";
        // Mosala : deux couveuses du même modèle que celle qui est réformée, pour la règle « pièce jumelle ».
        $model = $hospital === 1 && $type === MachineType::Incubator ? $models[0] : $models[$this->random->getInt(0, count($models) - 1)];
        $next = $this->now->copy()->addDays($this->random->getInt(-12, $every))->toDateString();
        $created = $start->copy()->subDays($this->random->getInt(100, 900));

        $status = 'in_service';
        $this->state($id, 'in_service', $start);
        $retired = $key === '1.incubator.3';
        $current = $this->currentIncident($key);

        $t = $start->copy()->addHours($this->random->getInt(24 * 8, 24 * 110));
        $limit = $this->now->copy()->subDays($current || $retired ? 45 : 5);
        if ($key === '4.xray.1') {
            // Trois pannes en 90 jours : machine « à surveiller ».
            $t = $this->now->copy()->subDays(80)->addHours(3);
            $limit = $this->now->copy()->subDays(20);
        }
        while ($t->lt($limit)) {
            $t = $this->closedIncident($id, $hospital, $type, $t)->addHours($key === '4.xray.1' ? 24 * 30 : $this->random->getInt(24 * 45, 24 * 160));
        }
        if ($current) {
            $status = $this->openIncident($id, $hospital, $type, ...$current);
        }
        $retiredAt = null;
        if ($retired) {
            $status = 'retired';
            $retiredAt = $this->now->copy()->subDays(30);
            $this->state($id, 'retired', $retiredAt);
            $this->journal($id, $hospital, null, 1 + $hospital, 'retired', $retiredAt, data: ['reason' => 'Châssis fissuré, réparation trop coûteuse']);
        }

        $this->rows['machines'][] = [
            'id' => $id, 'hospital_id' => $hospital, 'type' => $type->value, 'name' => $type->label().($count > 1 ? " {$n}" : ''),
            'brand' => $brand, 'model' => $model, 'serial' => sprintf('DEMO-%s-%04d', strtoupper(substr($type->value, 0, 3)), $id), 'service' => $service,
            'token' => $this->secret("token.{$id}", 32), 'short_code' => $this->code("code.{$id}", 6),
            'status' => $status, 'under_watch' => $key === '4.xray.1', 'commissioned_on' => $created->toDateString(),
            'retired_at' => $retiredAt, 'retired_reason' => $retired ? 'Châssis fissuré, réparation trop coûteuse' : null,
            'maintenance_every_days' => $every, 'next_maintenance_on' => $retired ? null : $next, 'created_at' => $created, 'updated_at' => $this->now,
        ];
        $last = Carbon::parse($next)->subDays($every);
        $this->rows['maintenances'][] = ['machine_id' => $id, 'user_id' => $this->technician($hospital), 'done_on' => $last->toDateString(), 'note' => 'Nettoyage et contrôle des sécurités', 'created_at' => $last];
        $this->journal($id, $hospital, null, $this->technician($hospital), 'maintenance', $last, data: ['note' => 'Nettoyage et contrôle des sécurités']);
    }

    /** @return array{0: IncidentStatus, 1: string, 2: Symptom, 3: int}|null état, gravité, symptôme, ancienneté en heures */
    private function currentIncident(string $key): ?array
    {
        return [
            '1.incubator.2' => [IncidentStatus::WaitingPart, 'down', Symptom::Overheating, 24 * 9],
            '1.autoclave.1' => [IncidentStatus::Assigned, 'degraded', Symptom::Leak, 26],
            '2.monitor.2' => [IncidentStatus::Repaired, 'down', Symptom::NoImage, 52],
            '3.vaccine_fridge.1' => [IncidentStatus::Reported, 'down', Symptom::NotCold, 3],
            '4.xray.1' => [IncidentStatus::InProgress, 'down', Symptom::NoImage, 47],
            '5.generator.1' => [IncidentStatus::Confirmed, 'degraded', Symptom::Overheating, 6],
            '6.autoclave.1' => [IncidentStatus::Assigned, 'down', Symptom::NoPower, 30],
            '9.ultrasound.1' => [IncidentStatus::InProgress, 'down', Symptom::NoImage, 20],
            '11.monitor.2' => [IncidentStatus::Assigned, 'down', Symptom::NoPower, 5],
            '12.vaccine_fridge.1' => [IncidentStatus::Confirmed, 'degraded', Symptom::Alarm, 8],
            '7.ultrasound.1' => [IncidentStatus::InProgress, 'down', Symptom::Broken, 74],
        ][$key] ?? null;
    }

    private function closedIncident(int $machine, int $hospital, MachineType $type, Carbon $t): Carbon
    {
        $down = $this->random->getInt(1, 10) > 3;
        $symptoms = $type->symptoms();
        $symptom = $symptoms[$this->random->getInt(0, count($symptoms) - 2)];
        $path = [IncidentStatus::Confirmed, IncidentStatus::Assigned, IncidentStatus::InProgress];
        if ($this->random->getInt(1, 4) === 1) {
            array_push($path, IncidentStatus::WaitingPart, IncidentStatus::InProgress);
        }
        array_push($path, IncidentStatus::Repaired, IncidentStatus::Verified);

        return $this->play($machine, $hospital, $down ? 'down' : 'degraded', $symptom, $t->copy(), $path, null);
    }

    private function openIncident(int $machine, int $hospital, MachineType $type, IncidentStatus $target, string $severity, Symptom $symptom, int $hours): string
    {
        $path = [];
        foreach ([IncidentStatus::Confirmed, IncidentStatus::Assigned, IncidentStatus::InProgress, IncidentStatus::WaitingPart] as $step) {
            if ($target === IncidentStatus::Reported) {
                break;
            }
            if ($step === IncidentStatus::WaitingPart && $target !== $step) {
                break;
            }
            $path[] = $step;
            if ($step === $target) {
                break;
            }
        }
        if ($target === IncidentStatus::Repaired) {
            $path[] = $target;
        }
        $at = $this->now->copy()->subHours($hours);
        $this->play($machine, $hospital, $severity, $symptom, $at, $path, $hours);

        if ($hospital === 1 && $type === MachineType::Incubator) {
            $this->alert(AlertType::TwinPart, $machine, $hospital, $at, 'Une machine du même modèle est réformée. Ses pièces pourraient servir, sous réserve de l\'avis du technicien.', [
                'model' => 'Mwana MW-200', 'twins' => [['name' => 'Couveuse 3', 'hospital' => 'Hôpital Démo Mosala', 'retired_on' => $this->now->copy()->subDays(30)->toDateString()]],
            ]);
        }
        if ($type === MachineType::Xray) {
            $this->alert(AlertType::Recurrent, $machine, $hospital, $at, '3 pannes en 90 jours : machine à surveiller.', ['count' => 3, 'limit' => 3, 'days' => 90]);
        }

        return $severity === 'down' ? 'down' : 'degraded';
    }

    /**
     * Rejoue une panne pas à pas. $openHours : ancienneté si la panne est encore ouverte (les étapes tiennent alors dans ce temps).
     *
     * @param  list<IncidentStatus>  $path
     */
    private function play(int $machine, int $hospital, string $severity, Symptom $symptom, Carbon $t, array $path, ?int $openHours): Carbon
    {
        $id = ++$this->incidentId;
        $technician = $this->technician($hospital);
        $first = $t->copy();
        $row = [
            'id' => $id, 'ref' => implode('-', str_split($this->code("ref.{$id}", 8), 4)), 'machine_id' => $machine, 'hospital_id' => $hospital,
            'severity' => $severity, 'symptom' => $symptom->value, 'assigned_to' => null, 'first_reported_at' => $first,
            'accepted_at' => null, 'repaired_at' => null, 'verified_at' => null, 'closed_at' => null,
        ];
        $this->journal($machine, $hospital, $id, null, 'reported', $first, null, IncidentStatus::Reported, ['severity' => $severity, 'symptom' => $symptom->value]);
        $this->rows['reports'][] = [
            'client_uuid' => $this->uuid("report.{$id}"), 'incident_id' => $id, 'severity' => $severity, 'symptom' => $symptom->value,
            'reported_at' => $first, 'received_at' => $first,
        ];
        $this->state($machine, $severity === 'down' ? 'down' : 'degraded', $first);

        $from = IncidentStatus::Reported;
        foreach ($path as $i => $to) {
            $minutes = $openHours !== null
                ? (int) floor($openHours * 60 / (count($path) + 1.5))
                : match ($to) {
                    IncidentStatus::Confirmed => $this->random->getInt(4, 55),
                    IncidentStatus::Assigned => $this->random->getInt(5, 90),
                    IncidentStatus::InProgress => $from === IncidentStatus::WaitingPart ? $this->random->getInt(1500, 9000) : $this->random->getInt(40, 900),
                    IncidentStatus::Repaired => $this->random->getInt(60, 900),
                    default => $this->random->getInt(20, 600),
                };
            $t->addMinutes($minutes);
            $byTechnician = in_array($to, [IncidentStatus::InProgress, IncidentStatus::WaitingPart, IncidentStatus::Repaired], true);
            $data = match ($to) {
                IncidentStatus::Assigned => ['technician' => $this->technicianName($technician)],
                IncidentStatus::WaitingPart => ['note' => 'Pièce commandée'],
                default => [],
            };
            $this->journal($machine, $hospital, $id, $byTechnician ? $technician : 1 + $hospital, 'transition', $t->copy(), $from, $to, $data);
            match ($to) {
                IncidentStatus::Assigned => $row['assigned_to'] = $technician,
                IncidentStatus::InProgress => $row['accepted_at'] ??= $t->copy(),
                IncidentStatus::Repaired => $row['repaired_at'] = $t->copy(),
                IncidentStatus::Verified => $row['verified_at'] = $row['closed_at'] = $t->copy(),
                default => null,
            };
            $from = $to;
        }
        if ($from === IncidentStatus::Verified) {
            $this->state($machine, 'in_service', $t->copy());
        }
        $this->rows['incidents'][] = $row + ['status' => $from->value, 'version' => 1 + count($path), 'created_at' => $first, 'updated_at' => $t->copy()];

        return $t;
    }

    /** @param array<string, mixed> $data */
    private function journal(int $machine, int $hospital, ?int $incident, ?int $user, string $type, Carbon $at, ?IncidentStatus $from = null, ?IncidentStatus $to = null, array $data = []): void
    {
        $this->rows['journal'][] = [
            'hospital_id' => $hospital, 'machine_id' => $machine, 'incident_id' => $incident, 'user_id' => $user,
            'actor' => $user === null ? 'Signaleur' : ($user < self::firstTechnician() ? self::MANAGERS[$user - 2].' Démo' : $this->technicianName($user)),
            'type' => $type, 'from_status' => $from?->value, 'to_status' => $to?->value, 'data' => $data ? json_encode($data) : null,
            'happened_at' => $at, 'recorded_at' => $at,
        ];
    }

    private function state(int $machine, string $status, Carbon $at): void
    {
        $last = array_key_last($this->rows['machine_states'] ?? []);
        if ($last !== null && $this->rows['machine_states'][$last]['machine_id'] === $machine) {
            $this->rows['machine_states'][$last]['ended_at'] = $at->copy();
        }
        $this->rows['machine_states'][] = ['machine_id' => $machine, 'status' => $status, 'started_at' => $at->copy(), 'ended_at' => null];
    }

    /** @param array<string, mixed> $facts */
    private function alert(AlertType $type, int $machine, int $hospital, Carbon $at, string $message, array $facts): void
    {
        $this->rows['alerts'][] = [
            'type' => $type->value, 'level' => $type->level(), 'hospital_id' => $hospital, 'machine_id' => $machine, 'incident_id' => $this->incidentId,
            'message' => $message, 'facts' => json_encode($facts), 'dedupe_key' => $type->value.':'.$this->incidentId, 'created_at' => $at,
        ];
    }

    /** Numéros des comptes : 1 l'agence, puis un responsable par hôpital, puis les techniciens, puis l'administrateur. */
    private static function firstTechnician(): int
    {
        return 2 + count(self::MANAGERS);
    }

    private function technician(int $hospital): int
    {
        $mine = array_keys(array_filter(self::TECHNICIANS, fn (array $t) => $t[1] === $hospital - 1));

        return self::firstTechnician() + $mine[0];
    }

    private function technicianName(int $id): string
    {
        return self::TECHNICIANS[$id - self::firstTechnician()][0].' Démo';
    }

    /** Stable après chaque remise à zéro (les étiquettes imprimées restent valables), mais impossible à deviner sans APP_KEY. */
    private function secret(string $label, int $length): string
    {
        return substr(hash_hmac('sha256', 'telema.demo.'.$label, (string) config('app.key')), 0, $length);
    }

    private function code(string $label, int $length): string
    {
        $alphabet = Machine::CODE_ALPHABET;

        return implode('', array_map(fn (string $pair) => $alphabet[hexdec($pair) % strlen($alphabet)], str_split($this->secret($label, $length * 2), 2)));
    }

    private function uuid(string $label): string
    {
        $h = $this->secret($label, 32);

        return substr($h, 0, 8).'-'.substr($h, 8, 4).'-4'.substr($h, 13, 3).'-a'.substr($h, 17, 3).'-'.substr($h, 20, 12);
    }
}
