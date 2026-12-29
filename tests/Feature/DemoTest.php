<?php

use App\Models\Hospital;
use App\Models\Incident;
use App\Models\Machine;
use App\Models\Report;
use App\Models\User;
use App\Services\BusinessRuleException;
use App\Services\DemoWorld;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

test('le jeu de données est complet et toujours identique', function () {
    Storage::fake('local');
    $world = app(DemoWorld::class);
    $world->reset();
    $print = fn () => [Machine::orderBy('id')->get(['id', 'name', 'model', 'status', 'short_code', 'token'])->makeVisible('token')->toArray(), Incident::orderBy('id')->pluck('status', 'ref')->toArray()];
    $first = $print();
    expect(Hospital::count())->toBe(12)->and(Hospital::where('province_code', 'CD-KN')->whereNotNull('commune')->count())->toBe(6)->and(Machine::count())->toBeGreaterThanOrEqual(75)->toBeLessThanOrEqual(90)->and(User::where('role', 'technician')->count())->toBe(14)
        ->and(Incident::count())->toBeGreaterThan(40);

    $mosala = Hospital::where('name', 'Hôpital Démo Mosala')->first();
    $lisanga = Hospital::where('name', 'Hôpital Démo Lisanga')->first();
    expect($mosala->machines()->where('type', 'incubator')->where('status', 'in_service')->count())->toBe(1)
        ->and($lisanga->machines()->where('type', 'incubator')->where('status', 'in_service')->count())->toBe(2);

    Storage::disk('local')->put('photos/visiteur.jpg', 'x');
    $this->postJson('/public/reports', reportBody(Machine::first(), ['comment' => 'Texte de visiteur']))->assertCreated();
    $this->actingAs(User::where('email', DemoWorld::ADMIN)->firstOrFail())->postJson('/demo/reinitialiser')->assertOk();
    expect($print())->toBe($first)->and(Report::whereNotNull('comment')->count())->toBe(0);
    Storage::disk('local')->assertMissing('photos/visiteur.jpg');
});

test('l\'histoire se joue par les vrais services, du signalement à la remise en service', function () {
    app(DemoWorld::class)->reset();
    $me = (string) Str::uuid();
    $m = Machine::orderBy('id')->first();
    $this->postJson('/demo/etape', ['step' => 'assign', 'player' => $me])->assertStatus(409);
    $this->postJson('/public/reports', reportBody($m));
    $this->getJson('/demo/donnees')->assertOk()->assertJsonPath('alerts.0.type', 'last_standing')->assertJsonPath('alerts.0.facts.sisters.0.hospital', 'Hôpital Démo Lisanga');
    foreach (['assign' => 'assigned', 'start' => 'in_progress', 'repair' => 'repaired'] as $step => $status) {
        $this->postJson('/demo/etape', ['step' => $step, 'player' => $me])->assertOk()->assertJsonPath('star.incident', $status)->assertJsonPath('star.status', 'down');
    }
    $this->postJson('/demo/etape', ['step' => 'verify', 'player' => $me])->assertJsonPath('star.status', 'in_service')->assertJsonPath('alerts', []);
});

test('scénario 10 : avec DEMO_MODE=false, la réinitialisation est impossible par tous les chemins', function () {
    app(DemoWorld::class)->reset();
    $m = Machine::first();
    $m->update(['name' => 'Témoin']);
    config(['telema.demo_mode' => false]);

    foreach (['/demo', '/demo/donnees'] as $url) {
        $this->get($url)->assertNotFound();
    }
    $this->postJson('/demo/reinitialiser')->assertUnauthorized();
    $this->postJson('/demo/etape', ['step' => 'prepare'])->assertNotFound();
    $this->postJson('/connexion/demo', ['id' => 1])->assertNotFound();
    $this->artisan('telema:demo-reset')->assertFailed();
    expect(fn () => app(DemoWorld::class)->reset())->toThrow(BusinessRuleException::class)->and($m->refresh()->name)->toBe('Témoin');

    $this->actingAs(user('admin'))->postJson('/demo/reinitialiser')->assertNotFound();

    $event = collect(app(Schedule::class)->events())->first(fn ($e) => str_contains((string) $e->command, 'demo-reset'));
    expect($event->filtersPass(app()))->toBeFalse();
});

test('même avec DEMO_MODE=true, une base réelle n\'est jamais effacée', function () {
    hospital('Vrai hôpital');
    expect(fn () => app(DemoWorld::class)->reset())->toThrow(BusinessRuleException::class)->and(Hospital::count())->toBe(1);
});

test('chaque page s\'ouvre avec les données de démonstration', function (string $email, array $urls) {
    app(DemoWorld::class)->reset();
    $this->actingAs(User::where('email', $email.'@demo.telema.test')->firstOrFail());
    foreach ($urls as $url) {
        $this->get($url)->assertOk();
    }
})->with([
    ['admin', ['/comptes', '/hopitaux', '/hopitaux/1', '/profil', '/guide', '/reglages', '/api-jetons', '/api-documentation', '/national']],
    ['agence', ['/national', '/national/donnees?type=incubator&state=down&province=CD-KN', '/hopitaux/1', '/comptes', '/pannes', '/machines/1', '/maintenance', '/alertes', '/alertes?voir=passees', '/rapports', '/rapports/pdf', '/notifications']],
    ['responsable1', ['/hopital', '/pannes?state=closed', '/machines?q=couv', '/machines/ajouter', '/machines/1/modifier', '/importer', '/importer/modele', '/etiquettes', '/etiquettes/pdf?ids[]=1&ids[]=2', '/rapports/pdf', '/machines/1/fhir']],
    ['technicien1', ['/guide', '/profil', '/terrain', '/terrain/panne/XXXX', '/terrain/donnees', '/notifications']],
]);
