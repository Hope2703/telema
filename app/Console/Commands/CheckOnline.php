<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

/** À lancer avant d'ouvrir le site : chaque réglage dangereux en ligne est nommé, avec sa correction. */
class CheckOnline extends Command
{
    protected $signature = 'telema:verifier';

    protected $description = 'Vérifie les réglages de sécurité avant une mise en ligne';

    public function handle(): int
    {
        $reverb = config('broadcasting.connections.reverb');
        $demo = (bool) config('telema.demo_mode');
        $checks = [
            ['APP_ENV=production', config('app.env') === 'production'],
            ['APP_DEBUG=false, sinon les erreurs montrent le code', ! config('app.debug')],
            ['APP_KEY remplie', strlen((string) config('app.key')) > 40],
            ['APP_URL commence par https://', str_starts_with((string) config('app.url'), 'https://')],
            ['Cookies envoyés seulement en HTTPS (SESSION_SECURE_COOKIE)', (bool) config('session.secure')],
            ['Sessions chiffrées (SESSION_ENCRYPT=true)', (bool) config('session.encrypt')],
            ['Mot de passe de base rempli (DB_PASSWORD)', strlen((string) config('database.connections.pgsql.password')) >= 12],
            ['Secret du temps réel d\'au moins 32 caractères (REVERB_APP_SECRET)', strlen((string) ($reverb['secret'] ?? '')) >= 32],
            ['Temps réel en HTTPS (REVERB_PUBLIC_SCHEME=https)', ($reverb['public']['scheme'] ?? 'https') === 'https'],
            ['Un administrateur existe (php artisan telema:admin), ou c\'est une démonstration', $demo || User::query()->where('role', 'admin')->where('is_active', true)->exists()],
            ['Fichier public/hot absent', ! is_file(public_path('hot'))],
        ];
        foreach ($checks as [$label, $ok]) {
            $this->line(($ok ? '<info>  bon  </info> ' : '<error> non   </error> ').$label);
        }
        $bad = count(array_filter($checks, fn (array $c) => ! $c[1]));
        $this->newLine();
        if ($demo) {
            $this->line('DEMO_MODE=true : les comptes de test sont ouverts, et la base est remise à zéro chaque nuit. Jamais avec de vraies données.');
        }
        $bad ? $this->error("{$bad} réglage(s) à corriger avant d'ouvrir le site.") : $this->info('Prêt pour la mise en ligne.');

        return $bad ? self::FAILURE : self::SUCCESS;
    }
}
