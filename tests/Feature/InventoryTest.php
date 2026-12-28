<?php

use App\Enums\MachineStatus;
use App\Models\Import;
use App\Models\Machine;
use App\Services\MonthlyReport;
use App\Services\Statistics;
use Illuminate\Http\UploadedFile;

const HEAD = "type;nom;marque;modele;numero_serie;service;mise_en_service;maintenance_jours\n";

function csvFile(string $body): array
{
    return ['file' => UploadedFile::fake()->createWithContent('m.csv', HEAD.$body)];
}

beforeEach(function () {
    $this->h = hospital();
    $this->boss = user('manager', $this->h);
    $this->actingAs($this->boss);
});

test('scénario 9 : un import avec erreurs n\'écrit rien', function () {
    machine($this->h)->update(['serial' => 'DEJA']);
    $to = $this->post('/importer', csvFile("Couveuse;C1;Mwana;MW;S1;Néo;2024-01-01;90\nFusée;C2;M;M;S1;Néo;;\nMoniteur;;M;M;DEJA;Réa;demain;zéro\n"))->headers->get('Location');
    expect(Machine::count())->toBe(1);
    $errors = Import::firstOrFail()->errors;
    expect(collect($errors)->map(fn ($e) => $e['line'].$e['column'])->sort()->values()->all())->toBe(['3numero_serie', '3type', '4maintenance_jours', '4mise_en_service', '4nom', '4numero_serie']);
    $this->post($to.'/valider')->assertSessionHasErrors('rule');
    expect(Machine::count())->toBe(1);
});

test('un import juste n\'écrit qu\'après validation, et une seule fois', function () {
    $to = $this->post('/importer', csvFile("Couveuse;C1;Mwana;MW;S1;Néo;2024-01-01;90\n\"Réfrigérateur à vaccins\";\"Frigo; bleu\";Malili;ML;;Vaccination;;\n"))->headers->get('Location');
    expect(Machine::count())->toBe(0);
    $this->get($to)->assertOk();
    $this->actingAs(user('manager', hospital('B')))->get($to)->assertNotFound();
    $this->actingAs($this->boss)->post($to.'/valider')->assertRedirect('/machines');
    $this->post($to.'/valider');
    expect(Machine::count())->toBe(2)->and(Machine::where('name', 'Frigo; bleu')->firstOrFail()->type->value)->toBe('vaccine_fridge')
        ->and(Machine::where('name', 'C1')->firstOrFail()->next_maintenance_on->toDateString())->toBe(today()->addDays(90)->toDateString());
});

test('ajouter, modifier et réformer une machine', function () {
    $data = ['type' => 'monitor', 'name' => 'Moniteur 9', 'brand' => 'Motema', 'model' => 'MT', 'service' => 'Réa', 'serial' => 'X1', 'maintenance_every_days' => 30];
    $this->post('/machines', $data)->assertSessionHasNoErrors();
    $m = Machine::firstOrFail();
    expect(strlen($m->token))->toBe(32);
    $this->post('/machines', $data)->assertSessionHasErrors('serial');
    $this->put("/machines/{$m->id}", [...$data, 'service' => 'Urgences'])->assertSessionHasNoErrors();
    $i = incident($m);
    $this->post("/machines/{$m->id}/reforme", ['reason' => 'Usée'])->assertSessionHasErrors('rule');
    $this->post("/pannes/{$i->ref}/etat", ['to' => 'rejected', 'reason' => 'Erreur']);
    $this->post("/machines/{$m->id}/reforme", ['reason' => 'Usée'])->assertSessionHasNoErrors();
    expect(statusOf($m))->toBe(MachineStatus::Retired);
});

test('maintenance : la prochaine date est calculée et le rappel part une seule fois', function () {
    $m = machine($this->h);
    $m->update(['maintenance_every_days' => 30, 'next_maintenance_on' => today()->subDays(2)]);
    $this->artisan('telema:maintenance');
    $this->artisan('telema:maintenance');
    expect($this->boss->notifications()->count())->toBe(1);
    $this->post("/machines/{$m->id}/maintenance", ['done_on' => today()->toDateString()])->assertSessionHasNoErrors();
    expect($m->refresh()->next_maintenance_on->toDateString())->toBe(today()->addDays(30)->toDateString());
});

test('disponibilité : temps en service ÷ temps observé, hors réforme', function () {
    $this->travelTo('2026-06-30 00:00:00');
    $m = machine($this->h);
    $m->states()->delete();
    // 40 jours observés : 30 debout (dont 5 « marche mal »), 10 en panne ; puis réformée.
    foreach ([['in_service', 60, 35], ['degraded', 35, 30], ['down', 30, 20], ['retired', 20, null]] as [$s, $from, $to]) {
        $m->states()->create(['status' => $s, 'started_at' => now()->subDays($from), 'ended_at' => $to === null ? null : now()->subDays($to)]);
    }
    $r = app(Statistics::class)->availabilityOfMachine($m->id, now()->subDays(60), now());
    expect($r)->toBe(['rate' => 0.75, 'machine_days' => 40.0]);
    // Moins de 30 jours-machine : pas de pourcentage.
    expect(app(Statistics::class)->availabilityOfMachine($m->id, now()->subDays(25), now())['rate'])->toBeNull();
});

test('délai médian : masqué sous 5 remises en service', function () {
    $stats = app(Statistics::class);
    foreach ([1, 2, 3, 40, 100] as $n => $hours) {
        if ($n === 4) {
            expect($stats->medianRecovery(now()->subDays(90), now()))->toBe(['hours' => null, 'count' => 4]);
        }
        $i = incident(machine($this->h), 'verified');
        $i->update(['first_reported_at' => now()->subHours($hours), 'verified_at' => now()]);
    }
    expect($stats->medianRecovery(now()->subDays(90), now()->addMinute()))->toBe(['hours' => 3.0, 'count' => 5]);
});

test('étiquettes : PDF, réservé au responsable', function () {
    $m = machine($this->h);
    expect($this->get("/etiquettes/pdf?ids[]={$m->id}")->assertOk()->getContent())->toStartWith('%PDF');
    $this->actingAs(user('agency'))->get('/etiquettes')->assertForbidden();
});

test('le CSV neutralise les formules', function () {
    $m = machine($this->h);
    $m->update(['name' => '=1+1']);
    incident($m);
    expect(app(MonthlyReport::class)->csv(now(), $this->boss))->toContain("'=1+1");
});

test('un hôpital silencieux devient ancien, « Tout est à jour » le rafraîchit', function () {
    $this->h->update(['last_update_at' => now()->subDays(8)]);
    expect($this->h->isStale())->toBeTrue();
    $this->post('/hopital/a-jour');
    expect($this->h->refresh()->isStale())->toBeFalse();
});
