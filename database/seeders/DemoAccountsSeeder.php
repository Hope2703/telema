<?php

namespace Database\Seeders;

use App\Services\DemoWorld;
use Illuminate\Database\Seeder;

/** Remet les comptes de test dans leur état de départ (rôle, hôpital, mot de passe), sans toucher au reste. */
class DemoAccountsSeeder extends Seeder
{
    public function run(DemoWorld $world): void
    {
        $count = $world->restoreAccounts();
        $this->command->info("{$count} comptes de test prêts. Mot de passe commun : ".config('telema.demo_password'));
    }
}
