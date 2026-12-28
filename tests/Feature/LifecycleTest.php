<?php

use App\Enums\IncidentStatus;
use App\Enums\MachineStatus;
use App\Models\Conflict;
use App\Models\Journal;
use App\Services\BusinessRuleException;
use App\Services\IncidentService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

function fieldAction($incident, string $action, array $extra = []): array
{
    return [...['uuid' => (string) Str::uuid(), 'ref' => $incident->ref, 'action' => $action, 'base_version' => $incident->version], ...$extra];
}

test('scénario 6 : un passage d\'état interdit est refusé par le serveur', function () {
    $m = machine(hospital());
    $i = incident($m);
    $this->actingAs(user('manager', $m->hospital))->postJson("/pannes/{$i->ref}/etat", ['to' => 'verified', 'checklist' => IncidentService::CHECKLIST_KEYS])->assertUnprocessable();
    expect($i->refresh()->status)->toBe(IncidentStatus::Reported)->and(statusOf($m))->toBe(MachineStatus::Down);
});

test('tous les passages absents du tableau sont refusés', function () {
    $m = machine(hospital());
    $by = user('manager', $m->hospital);
    $i = incident($m);
    foreach (IncidentStatus::cases() as $from) {
        foreach (IncidentStatus::cases() as $to) {
            if (! $from->canBecome($to)) {
                DB::table('incidents')->where('id', $i->id)->update(['status' => $from->value]);
                expect(fn () => app(IncidentService::class)->transition($i, $to, $by, ['reason' => 'x', 'checklist' => IncidentService::CHECKLIST_KEYS]))->toThrow(BusinessRuleException::class);
            }
        }
    }
});

test('la machine ne revient en service qu\'après la vérification du responsable, contrôles cochés', function () {
    $m = machine(hospital());
    $tech = user('technician', $m->hospital);
    $boss = user('manager', $m->hospital);
    $i = incident($m);
    $this->actingAs($boss)->post("/pannes/{$i->ref}/etat", ['to' => 'assigned', 'technician_id' => $tech->id])->assertSessionHasNoErrors();
    $this->actingAs($tech);
    foreach (['accept', 'start', 'repair'] as $a) {
        $this->postJson('/terrain/actions', fieldAction($i->refresh(), $a))->assertOk()->assertJson(['outcome' => 'applied']);
    }
    expect($i->refresh()->status)->toBe(IncidentStatus::Repaired)->and(statusOf($m))->toBe(MachineStatus::Down);

    $this->actingAs($boss)->postJson("/pannes/{$i->ref}/etat", ['to' => 'verified', 'checklist' => ['tested']])->assertUnprocessable();
    $this->post("/pannes/{$i->ref}/etat", ['to' => 'verified', 'checklist' => IncidentService::CHECKLIST_KEYS])->assertSessionHasNoErrors();
    expect(statusOf($m))->toBe(MachineStatus::InService)
        ->and(Journal::where('incident_id', $i->id)->pluck('to_status')->filter()->values()->all())->toBe(['reported', 'confirmed', 'assigned', 'in_progress', 'repaired', 'verified']);
});

test('le technicien ne peut pas vérifier et le responsable ne peut pas réparer', function () {
    $m = machine(hospital());
    $tech = user('technician', $m->hospital);
    $i = incident($m, 'assigned', $tech);
    $this->actingAs($tech)->postJson("/pannes/{$i->ref}/etat", ['to' => 'verified'])->assertForbidden();
    $this->actingAs(user('manager', $m->hospital))->postJson("/pannes/{$i->ref}/etat", ['to' => 'in_progress'])->assertForbidden();
});

test('rejeter demande un motif et relève la machine, rouvrir la recouche', function () {
    $m = machine(hospital());
    $i = incident($m);
    $this->actingAs(user('manager', $m->hospital));
    $this->postJson("/pannes/{$i->ref}/etat", ['to' => 'rejected'])->assertUnprocessable();
    $this->post("/pannes/{$i->ref}/etat", ['to' => 'rejected', 'reason' => 'Débranchée']);
    expect(statusOf($m))->toBe(MachineStatus::InService);
    $this->post("/pannes/{$i->ref}/etat", ['to' => 'reopened']);
    expect(statusOf($m))->toBe(MachineStatus::Down);
});

test('une action du technicien renvoyée ne compte qu\'une fois', function () {
    $m = machine(hospital());
    $tech = user('technician', $m->hospital);
    $i = incident($m, 'in_progress', $tech);
    $body = fieldAction($i, 'part', ['part_name' => 'Fusible', 'part_quantity' => 2]);
    $this->actingAs($tech)->postJson('/terrain/actions', $body)->assertJson(['outcome' => 'applied']);
    $this->postJson('/terrain/actions', $body)->assertJson(['outcome' => 'duplicate']);
    expect($i->parts()->count())->toBe(1);
});

test('trois actions faites hors ligne passent dans l\'ordre avec la même version de départ', function () {
    $m = machine(hospital());
    $tech = user('technician', $m->hospital);
    $i = incident($m, 'assigned', $tech);
    $v = $i->version;
    $this->actingAs($tech);
    foreach (['accept', 'start', 'repair'] as $a) {
        $this->postJson('/terrain/actions', fieldAction($i, $a, ['base_version' => $v]))->assertJson(['outcome' => 'applied']);
    }
    expect($i->refresh()->status)->toBe(IncidentStatus::Repaired);
});

test('un conflit garde les deux versions et le responsable tranche', function (string $keep, string $final) {
    $h = hospital();
    $m = machine($h);
    [$a, $b] = [user('technician', $h), user('technician', $h)];
    $i = incident($m, 'assigned', $a);
    $old = $i->version;
    // Pendant que A est hors ligne, le responsable confie la panne à B.
    $boss = user('manager', $h);
    app(IncidentService::class)->transition($i, IncidentStatus::Assigned, $boss, ['technician' => $b]);
    $this->actingAs($a)->postJson('/terrain/actions', fieldAction($i, 'start', ['base_version' => $old, 'note' => 'Déjà sur place']))->assertOk()->assertJson(['outcome' => 'conflict']);
    expect($i->refresh()->assigned_to)->toBe($b->id)->and(Journal::where('type', 'conflict')->first()->data['note'])->toBe('Déjà sur place');

    $c = Conflict::firstOrFail();
    $this->actingAs(user('manager', hospital('Autre')))->post("/conflits/{$c->id}", ['keep' => 'field'])->assertNotFound();
    $this->actingAs($boss)->post("/conflits/{$c->id}", ['keep' => $keep])->assertSessionHasNoErrors();
    expect($i->refresh()->status->value)->toBe($final)->and($c->refresh()->resolution)->toBe($keep)->and(Journal::where('type', 'conflict')->count())->toBe(1);
})->with([['field', 'in_progress'], ['server', 'assigned']]);
