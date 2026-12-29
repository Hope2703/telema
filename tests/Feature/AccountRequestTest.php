<?php

use App\Models\AccountRequest;
use App\Models\User;
use App\Services\DemoWorld;
use App\Services\NationalSnapshot;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\Facades\Notification;

/** @return array<string, mixed> */
function ask(array $extra = []): array
{
    return [...['name' => 'Personne Fictive', 'email' => 'Fictive@exemple.test', 'phone' => '+243 000 000 300', 'role' => 'manager', 'hospital_id' => null, 'hospital_name' => 'Centre fictif'], ...$extra];
}

test('une demande n\'ouvre aucun accès tant que personne ne l\'a acceptée', function () {
    $this->get('/demander-un-compte')->assertOk();
    $this->post('/demander-un-compte', ask())->assertSessionHasNoErrors();
    $this->post('/demander-un-compte', ask(['name' => 'Nom corrigé']));
    expect(User::query()->count())->toBe(0)->and(AccountRequest::query()->count())->toBe(1)->and(AccountRequest::query()->value('name'))->toBe('Nom corrigé')->and(AccountRequest::query()->value('email'))->toBe('fictive@exemple.test');
});

test('on ne peut pas demander un rôle national, ni oublier l\'hôpital', function (array $extra, string $field) {
    $this->post('/demander-un-compte', ask($extra))->assertSessionHasErrors($field);
    expect(AccountRequest::query()->count())->toBe(0);
})->with([[['role' => 'admin'], 'role'], [['role' => 'agency'], 'role'], [['hospital_name' => null], 'hospital_name'], [['email' => 'faux'], 'email']]);

test('l\'agence accepte : le compte est créé dans le bon hôpital et la personne reçoit son lien', function () {
    Notification::fake();
    $h = hospital();
    $this->post('/demander-un-compte', ask(['role' => 'technician', 'hospital_id' => $h->id]));
    $r = AccountRequest::query()->firstOrFail();
    $this->actingAs(user('agency'));
    $this->get('/comptes')->assertOk()->assertSee('fictive@exemple.test');
    $this->post("/demandes/{$r->id}/accepter", [])->assertSessionHasErrors('hospital_id');
    $this->post("/demandes/{$r->id}/accepter", ['hospital_id' => $h->id])->assertSessionHasNoErrors()->assertSessionHas('secret');
    $new = User::query()->where('email', 'fictive@exemple.test')->firstOrFail();
    expect($new->isTechnician())->toBeTrue()->and($new->hospital_id)->toBe($h->id)->and($r->refresh()->status)->toBe('accepted');
    Notification::assertSentTo($new, ResetPassword::class);
    // Deux réponses en même temps : la seconde ne crée rien.
    $this->post("/demandes/{$r->id}/accepter", ['hospital_id' => $h->id])->assertSessionHasErrors('rule');
    expect(User::query()->where('email', 'fictive@exemple.test')->count())->toBe(1);
});

test('l\'agence refuse, et un responsable ne peut pas répondre', function () {
    $h = hospital();
    $this->post('/demander-un-compte', ask());
    $r = AccountRequest::query()->firstOrFail();
    $this->actingAs(user('manager', $h))->post("/demandes/{$r->id}/accepter", ['hospital_id' => $h->id])->assertForbidden();
    $this->actingAs(user('agency'))->post("/demandes/{$r->id}/refuser")->assertSessionHasNoErrors();
    expect($r->refresh()->status)->toBe('refused')->and(User::query()->where('email', 'fictive@exemple.test')->exists())->toBeFalse();
});

test('chacun change son nom, son numéro et son mot de passe, mais ni son rôle ni son hôpital', function () {
    $u = user('manager', $h = hospital());
    $this->actingAs($u)->put('/profil', ['name' => 'Nouveau Nom', 'phone' => '+243 000 000 400', 'role' => 'admin', 'hospital_id' => null, 'email' => 'autre@exemple.test'])->assertSessionHasNoErrors();
    $u->refresh();
    expect([$u->name, $u->phone, $u->role->value, $u->hospital_id])->toBe(['Nouveau Nom', '+243 000 000 400', 'manager', $h->id])->and($u->email)->not->toBe('autre@exemple.test');
    $new = ['password' => 'un-nouveau-mot-de-passe', 'password_confirmation' => 'un-nouveau-mot-de-passe'];
    $this->put('/profil/mot-de-passe', ['current_password' => 'faux', ...$new])->assertSessionHasErrors('current_password');
    $this->put('/profil/mot-de-passe', ['current_password' => 'mot-de-passe-de-test', ...$new])->assertSessionHasNoErrors();
    expect(password_verify('un-nouveau-mot-de-passe', $u->refresh()->password))->toBeTrue();
    $this->get('/profil')->assertOk();
});

test('le guide se montre une fois, et le mot de passe partagé des comptes de test ne change pas', function () {
    $u = user('manager', hospital());
    expect($u->needsGuide())->toBeTrue();
    $this->actingAs($u)->post('/guide/vu')->assertRedirect();
    expect($u->refresh()->needsGuide())->toBeFalse();
    $this->get('/guide')->assertOk();

    $demo = user('agency');
    $demo->update(['email' => 'essai'.DemoWorld::EMAIL_DOMAIN]);
    $this->actingAs($demo)->put('/profil/mot-de-passe', ['current_password' => 'mot-de-passe-de-test', 'password' => 'un-nouveau-mot-de-passe', 'password_confirmation' => 'un-nouveau-mot-de-passe'])->assertForbidden();
});

test('la vue nationale commence par Kinshasa, et signale ce qui brûle ailleurs', function () {
    app(DemoWorld::class)->reset();
    $this->actingAs(User::query()->where('role', 'agency')->firstOrFail());
    $page = fn (string $q = '') => $this->get('/national'.$q)->assertOk()->viewData('page')['props'];
    expect($page()['filters']['province'])->toBe('CD-KN')->and($page()['initial']['hospitals'])->toHaveCount(6)
        ->and($page('?province=tout')['filters']['province'])->toBeNull()->and($page('?province=tout')['initial']['hospitals'])->toHaveCount(12)
        ->and($page()['initial']['zones'])->toMatchArray(['kinshasa' => ['hospitals' => 6, 'down' => $page()['initial']['figures']['down']]])
        ->and(NationalSnapshot::communes())->toHaveCount(24)->toContain('Kasa-Vubu', 'N\'djili', 'Mont-Ngafula');
});

test('un hôpital de Kinshasa a une commune ; ailleurs, elle est effacée', function () {
    $this->actingAs(user('admin'));
    $body = ['name' => 'Hôpital fictif', 'province_code' => 'CD-KN', 'city' => 'Kinshasa', 'lat' => -4.33, 'lng' => 15.3, 'phone' => null];
    $this->post('/hopitaux', $body)->assertSessionHasErrors('commune');
    $this->post('/hopitaux', [...$body, 'commune' => 'Inventée'])->assertSessionHasErrors('commune');
    $this->post('/hopitaux', [...$body, 'commune' => 'Gombe'])->assertSessionHasNoErrors();
    $this->post('/hopitaux', [...$body, 'name' => 'Autre', 'province_code' => 'CD-NK', 'city' => 'Goma', 'commune' => 'Gombe'])->assertSessionHasNoErrors();
    $this->assertDatabaseHas('hospitals', ['name' => 'Autre', 'commune' => null])->assertDatabaseHas('hospitals', ['name' => 'Hôpital fictif', 'commune' => 'Gombe']);
});
