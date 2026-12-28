<?php

namespace App\Console\Commands;

use App\Services\BusinessRuleException;
use App\Services\DemoWorld;
use Illuminate\Console\Command;

class DemoReset extends Command
{
    protected $signature = 'telema:demo-reset';

    protected $description = 'Remet les données de démonstration de départ (seulement si DEMO_MODE=true)';

    public function handle(DemoWorld $world): int
    {
        try {
            $world->reset();
        } catch (BusinessRuleException $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }
        $this->info('Données de démonstration prêtes.');

        return self::SUCCESS;
    }
}
