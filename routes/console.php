<?php

use Illuminate\Support\Facades\Schedule;

Schedule::command('telema:escalate')->everyMinute()->withoutOverlapping(5);
Schedule::command('telema:nightly')->dailyAt('02:00')->timezone('Africa/Kinshasa');
Schedule::command('telema:sauvegarde')->dailyAt('02:30')->timezone('Africa/Kinshasa')->when(fn () => app()->isProduction());
Schedule::command('telema:maintenance')->dailyAt('07:00')->timezone('Africa/Kinshasa');
Schedule::command('sanctum:prune-expired --hours=24')->daily();
// Le mode est revérifié au moment de l'exécution, puis encore par DemoWorld.
Schedule::command('telema:demo-reset')->dailyAt('03:00')->timezone('Africa/Kinshasa')->when(fn () => config('telema.demo_mode'));
