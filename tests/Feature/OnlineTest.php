<?php

use App\Models\AccountRequest;
use App\Models\Machine;
use App\Models\User;
use App\Notifications\AccountRefused;
use App\Notifications\TelemaNotification;
use App\Services\DemoWorld;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;

/** Tout ce qui s'ouvre sans compte est écrit ici. Une route ajoutée sans protection fait échouer ce test. */
test('sans compte, seules les routes prévues répondent', function () {
    $public = [
        '/', 'up', 'sw.js', 'coquille', 'signaler', 'm/{token}', 'c/{code}', 'suivi/{ref}', 'provinces.geojson', 'communes.geojson',
        'public/exemple', 'public/machines/{token}', 'public/codes/{code}', 'public/suivi/{ref}', 'public/reports',
        'fhir/StructureDefinition/operational-state', 'fhir/ValueSet/operational-state', 'fhir/CodeSystem/{id}',
        'connexion', 'connexion/demo', 'demander-un-compte', 'mot-de-passe-oublie', 'mot-de-passe/{token}', 'mot-de-passe',
        'demo', 'demo/donnees', 'demo/etape',
    ];
    $open = collect(Route::getRoutes()->getRoutes())
        ->reject(fn ($r) => collect($r->gatherMiddleware())->contains(fn ($m) => is_string($m) && ($m === 'auth' || str_starts_with($m, 'auth:'))))
        ->map(fn ($r) => $r->uri())->unique()
        ->reject(fn (string $uri) => str_starts_with($uri, '_') || str_starts_with($uri, 'storage/') || in_array($uri, ['broadcasting/auth', 'sanctum/csrf-cookie'], true));
    expect($open->diff($public)->values()->all())->toBe([]);
});

test('sans compte, les pages internes renvoient vers la connexion', function (string $url) {
    $this->get($url)->assertRedirect('/connexion');
})->with(['/national', '/national/donnees', '/pannes', '/machines', '/machines/1', '/machines/1/fhir', '/hopital', '/hopitaux', '/hopitaux/1', '/comptes', '/rapports', '/rapports/pdf', '/rapports/csv', '/etiquettes/pdf', '/terrain', '/terrain/donnees', '/reglages', '/openapi.json', '/api-documentation', '/profil', '/guide']);

test('le suivi public ne donne ni nom de personne, ni commentaire', function () {
    app(DemoWorld::class)->reset();
    $ref = DB::table('incidents')->where('status', 'waiting_part')->value('ref');
    $body = $this->get("/public/suivi/{$ref}")->assertOk()->getContent();
    expect($body)->toContain('Assign')->not->toContain('Démo"')->not->toContain('Béni')->not->toContain('Pièce commandée');
    expect($this->getJson('/demo/donnees')->getContent())->not->toContain('Assignée à B');
});

test('hors démonstration, la liste des hôpitaux n\'est pas publique', function () {
    config(['telema.demo_mode' => false]);
    $h = hospital('Hôpital discret');
    $this->get('/demander-un-compte')->assertOk()->assertDontSee('discret');
    $this->get('/')->assertOk()->assertDontSee('discret');
    $this->post('/demander-un-compte', ['name' => 'A', 'email' => 'a@exemple.test', 'role' => 'manager', 'hospital_id' => $h->id])->assertSessionHasErrors('hospital_id');
});

test('remettre la démonstration à zéro demande un compte administrateur', function () {
    app(DemoWorld::class)->reset();
    $this->postJson('/demo/reinitialiser')->assertUnauthorized();
    $this->actingAs(User::query()->where('role', 'agency')->firstOrFail())->postJson('/demo/reinitialiser')->assertForbidden();
});

test('une seule histoire à la fois, et elle n\'efface rien si rien n\'a changé', function () {
    app(DemoWorld::class)->reset();
    [$a, $b] = [(string) Str::uuid(), (string) Str::uuid()];
    DB::table('machines')->where('id', 30)->update(['service' => 'Changé par un visiteur']);
    $this->postJson('/demo/etape', ['step' => 'prepare', 'player' => $a])->assertOk();
    expect(DB::table('machines')->where('id', 30)->value('service'))->toBe('Changé par un visiteur');
    $this->postJson('/demo/etape', ['step' => 'prepare', 'player' => $b])->assertStatus(423);
    $this->travel(46)->seconds();
    $this->postJson('/demo/etape', ['step' => 'prepare', 'player' => $b])->assertOk();
    $this->travel(46)->seconds();
    // La couveuse de l'histoire est déjà en panne : il faut repartir des données de départ.
    $this->postJson('/public/reports', reportBody(Machine::query()->orderBy('id')->firstOrFail()))->assertCreated();
    $this->postJson('/demo/etape', ['step' => 'prepare', 'player' => $a])->assertOk()->assertJsonPath('star.status', 'in_service');
});

test('démonstration en ligne : pas d\'administrateur, pas de photo, comptes partagés protégés', function () {
    app(DemoWorld::class)->reset();
    config(['telema.showcase' => true]);
    $admin = User::query()->where('email', DemoWorld::ADMIN)->firstOrFail();
    $this->get('/connexion')->assertDontSee(DemoWorld::ADMIN);
    $this->postJson('/connexion/demo', ['id' => $admin->id])->assertNotFound();
    $this->post('/connexion', ['email' => strtoupper(DemoWorld::ADMIN), 'password' => config('telema.demo_password')])->assertSessionHasErrors('email');
    $this->assertGuest();
    $m = Machine::query()->orderBy('id')->firstOrFail();
    $this->getJson("/public/machines/{$m->token}")->assertJsonPath('photos', false);
    $this->postJson('/public/reports', reportBody($m, ['photo' => UploadedFile::fake()->image('a.jpg')]))->assertJsonValidationErrors('photo');

    $manager = User::query()->where('role', 'manager')->firstOrFail();
    $this->actingAs(User::query()->where('role', 'agency')->firstOrFail());
    $this->put("/comptes/{$manager->id}", ['name' => 'Pris', 'email' => 'pris@exemple.test', 'role' => 'manager', 'hospital_id' => 1])->assertForbidden();
    $this->put('/profil', ['name' => 'Pris'])->assertForbidden();
    $this->actingAs($admin)->get('/reglages')->assertUnauthorized();
});

test('une page de compte n\'est jamais gardée, et les en-têtes protègent le site', function () {
    $this->get('/connexion')->assertHeader('X-Frame-Options', 'SAMEORIGIN')->assertHeader('X-Robots-Tag', 'noindex')->assertHeader('Cross-Origin-Opener-Policy', 'same-origin');
    $this->get('/')->assertHeaderMissing('X-Robots-Tag');
    expect($this->actingAs(user('agency'))->get('/national')->headers->get('Cache-Control'))->toContain('no-store');
});

test('la vérification avant mise en ligne nomme ce qui ne va pas', function () {
    config(['app.debug' => true]);
    $this->artisan('telema:verifier')->expectsOutputToContain('APP_DEBUG=false')->assertFailed();
});

test('l\'agence est prévenue d\'une demande, la personne refusée aussi, avec la raison', function () {
    Notification::fake();
    $agency = user('agency');
    $ask = ['name' => 'Personne Fictive', 'email' => 'fictive@exemple.test', 'role' => 'manager', 'hospital_name' => 'Centre fictif'];
    $this->post('/demander-un-compte', $ask);
    $this->post('/demander-un-compte', $ask);
    // Deux envois, une seule demande : un seul message.
    Notification::assertSentToTimes($agency, TelemaNotification::class, 1);
    $r = AccountRequest::query()->firstOrFail();
    $this->actingAs($agency)->post("/demandes/{$r->id}/refuser", ['reason' => 'Hôpital inconnu'])->assertSessionHasNoErrors();
    Notification::assertSentTo($r, AccountRefused::class, fn ($n) => str_contains((string) $n->toMail($r)->render(), 'Hôpital inconnu'));
    $this->post("/demandes/{$r->id}/refuser")->assertSessionHasErrors('rule');
});
