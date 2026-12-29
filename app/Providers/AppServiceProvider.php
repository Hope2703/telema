<?php

namespace App\Providers;

use App\Services\Settings;
use App\Sms\HttpSmsGateway;
use App\Sms\LogSmsGateway;
use App\Sms\SmsGateway;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Middleware\TrustProxies;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->scoped(Settings::class);
        $this->app->bind(SmsGateway::class, fn () => config('telema.sms.driver') === 'http'
            ? new HttpSmsGateway(config('telema.sms.http'))
            : new LogSmsGateway);
    }

    public function boot(): void
    {
        Carbon::setLocale('fr');
        Password::defaults(fn () => Password::min(12));
        if (str_starts_with((string) config('app.url'), 'https://')) {
            URL::forceScheme('https');
        }

        // Derrière un serveur frontal, la vraie adresse du visiteur vient de ses en-têtes. On ne les croit que s'il est nommé.
        if ($proxies = config('telema.trusted_proxies')) {
            TrustProxies::at($proxies === '*' ? '*' : array_map(trim(...), explode(',', $proxies)));
        }
        // En ligne, n'importe qui peut entrer comme « agence » : Telema ne doit écrire à personne.
        if (config('telema.showcase')) {
            config(['mail.default' => 'array', 'telema.sms.driver' => 'log']);
        }

        // Large : tout un hôpital peut sortir par la même adresse. Une machine, elle, n'a pas besoin de 10 envois par minute.
        RateLimiter::for('report', fn (Request $r) => [
            Limit::perMinute(60)->by('ip:'.$r->ip()),
            Limit::perMinute(10)->by('machine:'.$r->input('token', $r->input('code', '')).':'.$r->ip()),
        ]);
        RateLimiter::for('lookup', fn (Request $r) => Limit::perMinute(60)->by($r->ip()));
        // Essais de codes courts : lents, pour qu'on ne puisse pas les parcourir.
        RateLimiter::for('code', fn (Request $r) => Limit::perMinute(15)->by($r->ip()));
        RateLimiter::for('login', fn (Request $r) => [
            Limit::perMinute(5)->by(mb_strtolower((string) $r->input('email')).'|'.$r->ip()),
            Limit::perMinute(30)->by($r->ip()),
        ]);
        RateLimiter::for('demo', fn (Request $r) => Limit::perMinute(60)->by($r->ip()));
        RateLimiter::for('demo-reset', fn (Request $r) => Limit::perMinute(6)->by($r->ip()));
        RateLimiter::for('api', fn (Request $r) => Limit::perMinute(60)->by($r->user()?->currentAccessToken()?->getKey() ?? $r->ip()));
    }
}
