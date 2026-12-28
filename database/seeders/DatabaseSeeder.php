<?php

namespace Database\Seeders;

use App\Models\Hospital;
use App\Services\DemoWorld;
use Illuminate\Database\Seeder;

/** « php artisan db:seed » : complète ce qui manque, n'efface jamais rien. */
class DatabaseSeeder extends Seeder
{
    public function run(DemoWorld $world): void
    {
        if (! config('telema.demo_mode')) {
            $this->command->warn('DEMO_MODE=false : aucun compte de test. Créez le premier administrateur avec : php artisan telema:admin');

            return;
        }
        // Base vide : hôpitaux, machines, pannes et comptes d'un coup.
        if (Hospital::query()->doesntExist()) {
            $world->reset();
        }
        $this->call(DemoAccountsSeeder::class);
    }
}
