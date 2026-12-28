<?php

use App\Enums\IncidentStatus;
use App\Enums\MachineStatus;
use App\Models\Incident;
use App\Models\Photo;
use App\Models\Report;
use App\Services\IncidentService;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

test('scénario 1 : un signalement complet sans compte', function () {
    $m = machine(hospital());

    $this->get('/m/'.$m->token)->assertOk()->assertSee($m->name);
    $res = $this->postJson('/public/reports', reportBody($m, ['comment' => 'Voyant rouge']))->assertCreated()->assertJson(['outcome' => 'created']);

    expect(statusOf($m))->toBe(MachineStatus::Down);
    $this->getJson('/public/suivi/'.$res['ref'])->assertOk()->assertJson(['status' => 'reported', 'reports' => 1])->assertJsonPath('steps.0.type', 'reported');
    $this->assertGuest();
});

test('scénario 3 : le même envoi répété cinq fois crée une seule panne', function () {
    $m = machine(hospital());
    $body = reportBody($m);
    $refs = [];
    foreach (range(1, 5) as $i) {
        $refs[] = $this->postJson('/public/reports', $body)->assertSuccessful()->json('ref');
    }
    expect(array_unique($refs))->toHaveCount(1)->and(Incident::count())->toBe(1)->and(Report::count())->toBe(1);
});

test('scénario 4 : deux personnes signalent la même machine, une panne et deux confirmations', function () {
    $m = machine(hospital());
    $first = $this->postJson('/public/reports', reportBody($m))->assertCreated()->json('ref');
    $this->postJson('/public/reports', reportBody($m))->assertOk()->assertJson(['outcome' => 'confirmed', 'ref' => $first]);

    expect(Incident::count())->toBe(1)->and(Report::count())->toBe(2);
    $this->getJson('/public/suivi/'.$first)->assertJson(['reports' => 2]);
});

test('le même téléphone ne compte pas deux fois', function () {
    $m = machine(hospital());
    $device = (string) Str::uuid();
    $this->postJson('/public/reports', reportBody($m, ['device_id' => $device]));
    $this->postJson('/public/reports', reportBody($m, ['device_id' => $device]))->assertOk()->assertJson(['outcome' => 'already_yours']);
    expect(Report::count())->toBe(1);
});

test('« marche mal » puis « ne marche plus » aggrave la panne ouverte', function () {
    $m = machine(hospital());
    $this->postJson('/public/reports', reportBody($m, ['severity' => 'degraded']));
    expect(statusOf($m))->toBe(MachineStatus::Degraded);
    $this->postJson('/public/reports', reportBody($m));
    expect(statusOf($m))->toBe(MachineStatus::Down)->and(Incident::count())->toBe(1);
});

test('un signalement hors ligne plus ancien que la remise en service ne recouche pas la machine', function () {
    $m = machine(hospital());
    $this->travel(-3)->hours();
    $i = incident($m);
    $this->travelBack();
    foreach (['confirmed', 'assigned', 'in_progress', 'repaired', 'verified'] as $s) {
        $tech ??= user('technician', $m->hospital);
        $i = app(IncidentService::class)->transition($i, IncidentStatus::from($s), $tech, ['technician' => $tech, 'checklist' => IncidentService::CHECKLIST_KEYS]);
    }
    $this->postJson('/public/reports', reportBody($m, ['happened_at' => now()->subHour()->toIso8601String(), 'client_now' => now()->toIso8601String()]))
        ->assertOk()->assertJson(['outcome' => 'late', 'ref' => $i->ref]);
    expect(statusOf($m))->toBe(MachineStatus::InService)->and(Incident::count())->toBe(1);
});

test('l\'heure fausse du téléphone est corrigée', function () {
    $m = machine(hospital());
    // Téléphone en avance d'un an : signalé « il y a 2 heures » selon sa propre horloge.
    $phone = now()->addYear();
    $this->postJson('/public/reports', reportBody($m, ['happened_at' => $phone->copy()->subHours(2)->toIso8601String(), 'client_now' => $phone->toIso8601String()]));
    expect(abs(Incident::first()->first_reported_at->diffInSeconds(now()->subHours(2))))->toBeLessThan(5);
});

test('la base elle-même refuse deux pannes ouvertes', function () {
    $m = machine(hospital());
    $i = incident($m);
    $copy = collect($i->getAttributes())->except('id')->put('ref', 'AAAA-BBBB')->all();
    expect(fn () => DB::transaction(fn () => DB::table('incidents')->insert($copy)))->toThrow(UniqueConstraintViolationException::class);
});

test('le journal ne peut être ni modifié ni effacé', function () {
    incident(machine(hospital()));
    expect(fn () => DB::transaction(fn () => DB::table('journal')->update(['actor' => 'X'])))->toThrow(QueryException::class)
        ->and(fn () => DB::transaction(fn () => DB::table('journal')->delete()))->toThrow(QueryException::class);
});

test('la photo est vérifiée, redessinée sans métadonnées, et protégée', function () {
    Storage::fake('local');
    $h = hospital();
    $m = machine($h);
    $image = imagecreatetruecolor(2400, 1200);
    ob_start();
    imagejpeg($image);
    $jpeg = ob_get_clean();
    // Segment EXIF avec une fausse position.
    $exif = "Exif\0\0GPS-SECRET";
    $jpeg = substr($jpeg, 0, 2)."\xFF\xE1".pack('n', strlen($exif) + 2).$exif.substr($jpeg, 2);
    $this->post('/public/reports', reportBody($m, ['photo' => UploadedFile::fake()->createWithContent('p.jpg', $jpeg)]), ['Accept' => 'application/json'])->assertCreated();

    $photo = Photo::firstOrFail();
    $stored = Storage::disk('local')->get($photo->path);
    expect($stored)->not->toContain('GPS-SECRET')->and(getimagesizefromstring($stored)[0])->toBe(1600);

    $this->get('/photos/'.$photo->id)->assertRedirect('/connexion');
    $this->actingAs(user('manager', hospital('Autre')))->get('/photos/'.$photo->id)->assertNotFound();
    $this->actingAs(user('manager', $h))->get('/photos/'.$photo->id)->assertOk();
});

test('un faux fichier photo est refusé et rien n\'est créé', function () {
    $m = machine(hospital());
    $this->post('/public/reports', reportBody($m, ['photo' => UploadedFile::fake()->createWithContent('p.jpg', '<?php echo 1;')]), ['Accept' => 'application/json'])->assertUnprocessable();
    expect(Incident::count())->toBe(0);
});

test('jeton inconnu, champs faux et machine réformée sont refusés', function () {
    $m = machine(hospital());
    $this->get('/m/inconnu')->assertNotFound();
    $this->postJson('/public/reports', reportBody($m, ['symptom' => 'pirate']))->assertUnprocessable();
    $this->postJson('/public/reports', reportBody(machine(hospital('B'), status: 'retired')))->assertUnprocessable();
});

test('le code court marche, en minuscules et avec un espace', function () {
    $m = machine(hospital());
    $typed = strtolower(substr($m->short_code, 0, 3).' '.substr($m->short_code, 3));
    $this->getJson('/public/codes/'.rawurlencode($typed))->assertOk()->assertJson(['name' => $m->name]);
    $this->postJson('/public/reports', collect(reportBody($m))->except('token')->put('code', $typed)->all())->assertCreated();
});

test('la fréquence d\'envoi est limitée', function () {
    $m = machine(hospital());
    foreach (range(1, 10) as $_) {
        $this->postJson('/public/reports', reportBody($m))->assertSuccessful();
    }
    $this->postJson('/public/reports', reportBody($m))->assertTooManyRequests();
});
