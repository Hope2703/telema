<?php

use App\Enums\AlertType;
use App\Models\Alert;
use App\Models\Incident;
use App\Notifications\TelemaNotification;
use App\Services\Settings;
use App\Sms\HttpSmsGateway;
use App\Sms\LogSmsGateway;
use App\Sms\SmsGateway;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;

test('scénario 5 : la dernière couveuse tombe, alerte maximale et bonne machine sœur', function () {
    $h = hospital();
    $far = hospital('Loin', -11.66, 27.48);
    $near = hospital('Proche', -4.40, 15.37);
    $emptyNear = hospital('Plus proche mais en panne', -4.31, 15.31);
    $m = machine($h);
    machine($h, status: 'down');
    machine($far);
    machine($near);
    machine($near);
    machine($emptyNear, status: 'down');
    Notification::fake();
    [$boss, $agency] = [user('manager', $h), user('agency')];

    $this->postJson('/public/reports', reportBody($m))->assertCreated();

    $alert = Alert::where('type', AlertType::LastStanding)->firstOrFail();
    expect($alert->level)->toBe('max')->and($alert->facts['total'])->toBe(2)->and($alert->facts['standing'])->toBe(0)
        ->and(array_column($alert->facts['sisters'], 'hospital'))->toBe(['Proche', 'Loin'])
        ->and($alert->facts['sisters'][0]['in_service'])->toBe(2)->and($alert->facts['sisters'][0]['distance_km'])->toBeGreaterThan(12)->toBeLessThan(15)
        ->and(array_keys($alert->facts['sisters'][0]))->toEqualCanonicalizing(['hospital_id', 'hospital', 'city', 'in_service', 'distance_km']);
    Notification::assertSentTo([$boss, $agency], TelemaNotification::class, fn ($n) => $n->urgent && $n->title === 'Dernière debout');
});

test('pas d\'alerte maximale s\'il reste une machine debout, ou si le type n\'est pas vital', function () {
    $h = hospital();
    machine($h);
    $this->postJson('/public/reports', reportBody(machine($h)));
    $this->postJson('/public/reports', reportBody(machine($h, 'ultrasound')));
    expect(Alert::where('type', AlertType::LastStanding)->count())->toBe(0);
});

test('l\'alerte s\'éteint quand la machine est vérifiée', function () {
    incident(machine(hospital()), 'verified');
    expect(Alert::where('type', AlertType::LastStanding)->firstOrFail()->resolved_at)->not->toBeNull();
});

test('scénario 8 : une panne vitale sans réponse est escaladée une seule fois par niveau', function () {
    $h = hospital();
    [$boss, $agency] = [user('manager', $h), user('agency')];
    machine($h);
    $this->postJson('/public/reports', reportBody(machine($h)));
    Notification::fake();
    $this->artisan('telema:escalate');
    expect(Alert::count())->toBe(0);

    $this->travel(16)->minutes();
    $this->artisan('telema:escalate');
    $this->artisan('telema:escalate');
    Notification::assertSentToTimes($boss, TelemaNotification::class, 1);
    Notification::assertNotSentTo($agency, TelemaNotification::class);

    $this->travel(50)->minutes();
    $this->artisan('telema:escalate');
    $this->artisan('telema:escalate');
    Notification::assertSentToTimes($agency, TelemaNotification::class, 1);
    expect(Alert::where('type', AlertType::EscalationManager)->count())->toBe(1)->and(Alert::where('type', AlertType::EscalationAgency)->count())->toBe(1);
});

test('une panne confirmée ou non vitale n\'est pas escaladée, et le délai est réglable', function () {
    $h = hospital();
    machine($h);
    machine($h);
    incident(machine($h), 'confirmed');
    incident(machine($h, 'xray'));
    $this->travel(3)->hours();
    $this->artisan('telema:escalate');
    expect(Alert::whereIn('type', [AlertType::EscalationManager, AlertType::EscalationAgency])->count())->toBe(0);
    app(Settings::class)->save(['escalation_manager_minutes' => 5]);
    incident(machine($h));
    $this->travel(6)->minutes();
    $this->artisan('telema:escalate');
    expect(Alert::where('type', AlertType::EscalationManager)->count())->toBe(1);
});

test('pièce jumelle et panne à répétition', function () {
    $h = hospital();
    machine(hospital('B'), status: 'retired');
    $m = machine($h, 'xray');
    $twin = machine($h);
    incident($twin);
    expect(Alert::where('type', AlertType::TwinPart)->firstOrFail()->facts['twins'][0]['hospital'])->toBe('B');
    foreach ([60, 30, 0] as $ago) {
        $this->travelTo(now()->subDays($ago));
        incident($m, $ago ? 'verified' : 'reported');
        $this->travelBack();
    }
    expect($m->refresh()->under_watch)->toBeTrue()->and(Alert::where('type', AlertType::Recurrent)->firstOrFail()->facts['count'])->toBe(3);
    $this->travel(100)->days();
    $this->artisan('telema:nightly');
    expect($m->refresh()->under_watch)->toBeFalse();
});

test('SMS : pilote journal par défaut, pilote HTTP avec un faux serveur', function () {
    expect(app(SmsGateway::class))->toBeInstanceOf(LogSmsGateway::class);
    Log::spy();
    app(SmsGateway::class)->send('+243000000123', 'Bonjour');
    Log::shouldHaveReceived('info')->withArgs(fn ($m, $c) => str_ends_with($c['to'], '123') && ! str_contains($c['to'], '243'));

    config(['telema.sms.driver' => 'http', 'telema.sms.http' => ['url' => 'https://sms.exemple.test/send', 'token' => 'jeton', 'to_field' => 'dest', 'text_field' => 'txt', 'from' => 'Telema']]);
    Http::fake(['sms.exemple.test/*' => Http::sequence()->push(['ok' => true])->push('', 500)]);
    $gateway = app(SmsGateway::class);
    expect($gateway)->toBeInstanceOf(HttpSmsGateway::class);
    $gateway->send('+243000000123', 'Bonjour');
    Http::assertSent(fn ($r) => $r['dest'] === '+243000000123' && $r['txt'] === 'Bonjour' && $r->hasHeader('Authorization', 'Bearer jeton'));
    expect(fn () => $gateway->send('+243000000123', 'x'))->toThrow(RequestException::class);
});

test('SMS seulement pour l\'urgent', function () {
    $u = user('manager', hospital());
    $u->update(['phone' => '+243000000001']);
    expect((new TelemaNotification('a', 'b', '/'))->via($u))->toBe(['database', 'mail'])->and((new TelemaNotification('a', 'b', '/', true))->via($u))->toHaveCount(3);
});

test('un serveur temps réel arrêté ne bloque pas un signalement', function () {
    config(['broadcasting.default' => 'reverb', 'broadcasting.connections.reverb.key' => 'k', 'broadcasting.connections.reverb.secret' => 's', 'broadcasting.connections.reverb.app_id' => 'a', 'broadcasting.connections.reverb.options.port' => 9]);
    $this->postJson('/public/reports', reportBody(machine(hospital())))->assertCreated();
    expect(Incident::count())->toBe(1);
});
