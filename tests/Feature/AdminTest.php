<?php

use App\Models\User;
use App\Services\DemoWorld;
use Database\Seeders\DatabaseSeeder;

test('l\'administrateur configure tout, l\'agence seulement les comptes', function () {
    foreach (['/hopitaux', '/reglages', '/api-jetons', '/api-documentation', '/comptes', '/national', '/pannes', '/machines', '/rapports'] as $url) {
        $this->actingAs(user('admin'))->get($url)->assertOk();
    }
    foreach (['/hopitaux', '/reglages', '/api-jetons'] as $url) {
        $this->actingAs(user('agency'))->get($url)->assertForbidden();
    }
    $this->actingAs(user('agency'))->get('/comptes')->assertOk();
});

test('l\'agence ne peut ni créer, ni modifier, ni récupérer un compte administrateur', function () {
    [$agency, $admin] = [user('agency'), user('admin')];
    $this->actingAs($agency)->post('/comptes', ['name' => 'X', 'email' => 'x@exemple.test', 'role' => 'admin'])->assertSessionHasErrors('role');
    $this->put("/comptes/{$admin->id}", ['name' => 'X', 'email' => $admin->email, 'role' => 'agency', 'active' => true])->assertForbidden();
    $this->post("/comptes/{$admin->id}/lien")->assertForbidden();
    $this->put("/comptes/{$agency->id}", ['name' => 'X', 'email' => $agency->email, 'role' => 'admin', 'active' => true])->assertSessionHasErrors('role');
    expect($agency->refresh()->role->value)->toBe('agency')->and($admin->refresh()->role->value)->toBe('admin');
    $this->actingAs($admin)->post('/comptes', ['name' => 'Second', 'email' => 'second@exemple.test', 'role' => 'admin'])->assertSessionHasNoErrors();
});

test('les seeds créent les 20 comptes de test et ne détruisent rien', function () {
    $this->seed(DatabaseSeeder::class);
    expect(User::query()->selectRaw('role, count(*) as n')->groupBy('role')->pluck('n', 'role')->all())->toEqualCanonicalizing(['admin' => 1, 'agency' => 1, 'manager' => 8, 'technician' => 10]);
    $mine = user('admin');
    User::query()->where('email', 'admin'.DemoWorld::EMAIL_DOMAIN)->update(['is_active' => false, 'password' => 'autre']);
    $this->seed(DatabaseSeeder::class);
    expect($mine->refresh()->exists)->toBeTrue()->and(User::query()->count())->toBe(21);
    foreach (['admin' => '/comptes', 'agence' => '/national', 'responsable3' => '/hopital', 'technicien4' => '/terrain'] as $login => $home) {
        $this->post('/connexion', ['email' => $login.DemoWorld::EMAIL_DOMAIN, 'password' => config('telema.demo_password')])->assertRedirect($home);
        $this->post('/deconnexion');
    }
});

test('hors démonstration, les comptes de test sont fermés, même avec le bon mot de passe ou une session ouverte', function () {
    $this->seed(DatabaseSeeder::class);
    $admin = User::query()->where('email', 'admin'.DemoWorld::EMAIL_DOMAIN)->firstOrFail();
    config(['telema.demo_mode' => false]);
    $this->post('/connexion', ['email' => 'ADMIN'.DemoWorld::EMAIL_DOMAIN, 'password' => config('telema.demo_password')])->assertSessionHasErrors('email');
    $this->assertGuest();
    $this->actingAs($admin)->get('/comptes')->assertUnauthorized();
    $this->get('/connexion')->assertDontSee(config('telema.demo_password'));
});
