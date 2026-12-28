<?php

use App\Services\FhirDevice;

function bearer($user, array $abilities): array
{
    return ['Authorization' => 'Bearer '.$user->createToken('t', $abilities)->plainTextToken];
}

test('l\'API demande un jeton, avec le bon droit', function () {
    $m = machine(hospital());
    $this->getJson('/api/v1/machines')->assertUnauthorized();
    $u = user('agency');
    $this->getJson('/api/v1/machines', bearer($u, ['hospitals:read']))->assertForbidden();
    app('auth')->forgetGuards();
    $res = $this->getJson('/api/v1/machines', bearer($u, ['machines:read']))->assertOk()->assertJsonPath('meta.total', 1);
    expect($res->getContent())->not->toContain($m->token);
});

test('un jeton suit les droits de son propriétaire', function () {
    [$a, $b] = [hospital('A'), hospital('B')];
    machine($a);
    $mb = machine($b);
    $h = bearer(user('manager', $a), ['machines:read', 'hospitals:read', 'incidents:read']);
    $this->getJson('/api/v1/machines', $h)->assertJsonPath('meta.total', 1);
    $this->getJson("/api/v1/machines/{$mb->id}", $h)->assertNotFound();
    $this->getJson("/api/v1/machines/{$mb->id}/fhir", $h)->assertNotFound();
    $this->getJson('/api/v1/hospitals', $h)->assertJsonCount(1, 'data');
    $this->getJson('/api/v1/incidents', $h)->assertOk();
});

test('l\'API est en lecture seule et limitée', function () {
    $h = bearer(user('agency'), ['machines:read']);
    $this->postJson('/api/v1/machines', [], $h)->assertMethodNotAllowed();
    foreach (range(1, 60) as $_) {
        $last = $this->getJson('/api/v1/machines?per_page=1', $h);
    }
    $last->assertOk();
    $this->getJson('/api/v1/machines', $h)->assertTooManyRequests();
});

test('FHIR : une panne ne rend pas la machine « inactive », une réforme oui', function () {
    $h = hospital();
    $build = fn ($s) => app(FhirDevice::class)->build(machine($h, status: $s));
    foreach (['in_service', 'degraded', 'down'] as $s) {
        expect($build($s)['status'])->toBe('active');
    }
    expect($build('down')['extension'][0]['valueCode'])->toBe('down')->and($build('retired')['status'])->toBe('inactive');
    $this->getJson('/fhir/StructureDefinition/operational-state')->assertOk()->assertJsonPath('url', $build('down')['extension'][0]['url']);
    $this->getJson('/fhir/CodeSystem/inconnu')->assertNotFound();
});

test('la documentation OpenAPI décrit exactement les routes de l\'API', function () {
    $spec = json_decode(file_get_contents(resource_path('openapi.json')), true);
    $routes = collect(app('router')->getRoutes())->map->uri()->filter(fn ($u) => str_starts_with($u, 'api/v1/'))->map(fn ($u) => substr($u, 3))->sort()->values()->all();
    expect(collect(array_keys($spec['paths']))->sort()->values()->all())->toBe($routes);
});
