<?php

use App\Models\User;
use App\Services\DemoWorld;
use App\Services\Trends;
use Illuminate\Support\Facades\DB;

test('les courbes disent la même chose que l\'inventaire', function () {
    app(DemoWorld::class)->reset();
    $t = app(Trends::class)->build(null);
    $today = end($t['days']);
    expect($t['days'])->toHaveCount(30)
        ->and($today['date'])->toBe(now('Africa/Kinshasa')->toDateString())
        ->and($today['standing'])->toBe(DB::table('machines')->whereIn('status', ['in_service', 'degraded'])->count())
        ->and($today['total'])->toBe(DB::table('machines')->where('status', '!=', 'retired')->count())
        ->and($t['weeks'])->toHaveCount(12)
        ->and(array_sum(array_column($t['weeks'], 'opened')))->toBe(DB::table('incidents')->where('status', '!=', 'rejected')->where('first_reported_at', '>', now()->subWeeks(12))->count())
        ->and(array_sum(array_column($t['types'], 'down')))->toBe(DB::table('machines')->where('status', 'down')->count());

    $line = app(Trends::class)->lifeline(2);
    expect(end($line['bands'])['status'])->toBe('down')->and(end($line['bands'])['to'])->toBe($line['to']);
});

test('un responsable ne reçoit que les courbes de son hôpital', function () {
    app(DemoWorld::class)->reset();
    $u = User::query()->where('email', 'responsable1@demo.telema.test')->firstOrFail();
    $mine = DB::table('machines')->where('hospital_id', 1)->where('status', '!=', 'retired')->count();
    $this->actingAs($u)->get('/hopital')->assertInertia(fn ($p) => $p->where('trends.days.29.total', $mine));
    $this->get('/rapports')->assertInertia(fn ($p) => $p->has('history', 6));
});
