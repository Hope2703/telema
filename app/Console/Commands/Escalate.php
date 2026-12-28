<?php

namespace App\Console\Commands;

use App\Services\AlertRules;
use Illuminate\Console\Command;

class Escalate extends Command
{
    protected $signature = 'telema:escalate';

    protected $description = 'Prévient le responsable puis l\'agence des pannes vitales sans réponse';

    public function handle(AlertRules $rules): int
    {
        $this->info($rules->escalate().' alerte(s) créée(s).');

        return self::SUCCESS;
    }
}
