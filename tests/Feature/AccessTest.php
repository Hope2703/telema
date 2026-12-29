<?php

use App\Models\User;
use App\Services\DemoWorld;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    [$this->a, $this->b] = [hospital('Hôpital A'), hospital('Hôpital B')];
    $this->mb = machine($this->b);
    $this->boss = user('manager', $this->a);
});

test('scénario 7 : le responsable A ne voit ni ne modifie rien de l\'hôpital B', function () {
    $i = incident($this->mb);
    $this->actingAs($this->boss);
    foreach (["/machines/{$this->mb->id}", "/machines/{$this->mb->id}/modifier", "/machines/{$this->mb->id}/fhir", "/pannes/{$i->ref}", "/etiquettes/pdf?ids[]={$this->mb->id}"] as $url) {
        $this->get($url)->assertNotFound();
    }
    $this->put("/machines/{$this->mb->id}", ['name' => 'Pirate'])->assertNotFound();
    $this->post("/machines/{$this->mb->id}/reforme", ['reason' => 'x'])->assertNotFound();
    $this->post("/machines/{$this->mb->id}/maintenance", ['done_on' => today()->toDateString()])->assertNotFound();
    $this->post("/pannes/{$i->ref}/etat", ['to' => 'confirmed'])->assertNotFound();
    $this->post("/pannes/{$i->ref}/notes", ['note' => 'x'])->assertNotFound();
    foreach (['/national', '/national/donnees', '/comptes', '/reglages', '/api-jetons', '/hopitaux', "/hopitaux/{$this->b->id}"] as $url) {
        $this->get($url)->assertForbidden();
    }
    foreach (['/machines', '/pannes', '/maintenance', '/alertes', '/hopital', '/etiquettes', '/rapports/csv'] as $url) {
        $res = $this->get($url)->assertOk();
        expect($url === '/rapports/csv' ? $res->streamedContent() : $res->getContent())->not->toContain('Hôpital B')->not->toContain($i->ref)->not->toContain($this->mb->short_code);
    }
    expect($this->mb->refresh()->name)->not->toBe('Pirate');
});

test('on ne peut pas assigner à un technicien d\'un autre hôpital', function () {
    $i = incident(machine($this->a), 'confirmed');
    $this->actingAs($this->boss)->postJson("/pannes/{$i->ref}/etat", ['to' => 'assigned', 'technician_id' => user('technician', $this->b)->id])->assertUnprocessable();
});

test('l\'agence voit tout mais ne modifie pas une machine ni une panne', function () {
    $i = incident($this->mb);
    $this->actingAs(user('agency'))->get("/machines/{$this->mb->id}")->assertOk();
    $this->get("/pannes/{$i->ref}")->assertOk();
    $this->postJson("/pannes/{$i->ref}/etat", ['to' => 'confirmed'])->assertForbidden();
});

test('le technicien ne voit que son hôpital', function () {
    $i = incident($this->mb, 'confirmed');
    $tech = user('technician', $this->a);
    expect($this->actingAs($tech)->getJson('/terrain/donnees')->assertOk()->json('machines'))->toBe([]);
    $this->postJson('/terrain/actions', ['uuid' => (string) Str::uuid(), 'ref' => $i->ref, 'action' => 'accept', 'base_version' => 1])->assertNotFound();
    $this->get('/machines')->assertForbidden();
});

test('les canaux temps réel suivent les mêmes droits', function () {
    config(['broadcasting.default' => 'reverb', 'broadcasting.connections.reverb.key' => 'k', 'broadcasting.connections.reverb.secret' => 's', 'broadcasting.connections.reverb.app_id' => 'a']);
    require base_path('routes/channels.php');
    $ask = fn (string $c) => $this->postJson('/broadcasting/auth', ['channel_name' => $c, 'socket_id' => '1.1']);
    $this->actingAs($this->boss);
    $ask('private-hospital.'.$this->a->id)->assertOk();
    $ask('private-hospital.'.$this->b->id)->assertForbidden();
    $ask('private-national')->assertForbidden();
});

test('un compte désactivé est mis dehors tout de suite', function () {
    $this->actingAs($this->boss)->get('/hopital')->assertOk();
    $this->boss->update(['is_active' => false]);
    $this->get('/hopital')->assertUnauthorized();
});

test('connexion : bon mot de passe, mauvais mot de passe, blocage', function () {
    $this->post('/connexion', ['email' => $this->boss->email, 'password' => 'mot-de-passe-de-test'])->assertRedirect('/hopital');
    $this->post('/deconnexion');
    // La connexion réussie compte aussi : 1 + 4 = 5 essais.
    foreach (range(1, 4) as $_) {
        $this->post('/connexion', ['email' => $this->boss->email, 'password' => 'faux'])->assertSessionHasErrors('email');
    }
    $this->post('/connexion', ['email' => $this->boss->email, 'password' => 'faux'])->assertTooManyRequests();
});

test('l\'agence crée un compte, l\'invité choisit son mot de passe', function () {
    Notification::fake();
    $this->actingAs(user('agency'))->post('/comptes', ['name' => 'Nouveau', 'email' => 'nouveau@exemple.test', 'role' => 'manager', 'hospital_id' => $this->a->id])->assertSessionHasNoErrors();
    $link = session('secret');
    $new = User::where('email', 'nouveau@exemple.test')->firstOrFail();
    Notification::assertSentTo($new, ResetPassword::class);
    $this->post('/deconnexion');
    $token = basename(parse_url($link, PHP_URL_PATH));
    $this->post('/mot-de-passe', ['token' => $token, 'email' => $new->email, 'password' => 'un-mot-de-passe-long', 'password_confirmation' => 'un-mot-de-passe-long'])->assertRedirect('/connexion');
    $this->post('/connexion', ['email' => $new->email, 'password' => 'un-mot-de-passe-long'])->assertRedirect('/hopital');
});

test('en-têtes de sécurité présents', function () {
    $r = $this->get('/connexion');
    expect($r->headers->get('Content-Security-Policy'))->toContain("frame-ancestors 'self'")->toContain("object-src 'none'")
        ->and($r->headers->get('X-Content-Type-Options'))->toBe('nosniff');
});

it('ouvre l\'espace du technicien par une navigation complète, car c\'est une autre application', function () {
    DB::statement('truncate table hospitals cascade');
    app(DemoWorld::class)->reset();
    $id = User::query()->where('email', 'technicien1@demo.telema.test')->value('id');
    $this->post('/connexion/demo', ['id' => $id], ['X-Inertia' => 'true'])->assertStatus(409)->assertHeader('X-Inertia-Location', url('/guide'));
    // Le guide vu, il arrive droit dans ses interventions.
    $this->post('/guide/vu', [], ['X-Inertia' => 'true'])->assertStatus(409)->assertHeader('X-Inertia-Location', url('/terrain'));
});
