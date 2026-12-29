<?php

namespace App\Console\Commands;

use App\Models\Machine;
use App\Services\FhirDevice;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

/** Écrit un export par état de machine, et les définitions, pour le validateur officiel de HL7. */
class FhirExamples extends Command
{
    protected $signature = 'telema:fhir-exemples {dossier}';

    protected $description = 'Écrit des exemples FHIR à valider';

    public function handle(FhirDevice $fhir): int
    {
        $dir = (string) $this->argument('dossier');
        File::ensureDirectoryExists($dir.'/definitions');
        $write = fn (string $name, ?array $data) => File::put("{$dir}/{$name}.json", (string) json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
        foreach (Machine::query()->with('hospital')->orderBy('id')->get()->unique('status') as $machine) {
            $write('Device-'.$machine->status->value, $fhir->build($machine));
        }
        $write('definitions/StructureDefinition-operational-state', FhirDevice::stateDefinition());
        $write('definitions/ValueSet-operational-state', FhirDevice::valueSet());
        $write('definitions/CodeSystem-operational-state', FhirDevice::codeSystem('operational-state'));
        $write('definitions/CodeSystem-machine-type', FhirDevice::codeSystem('machine-type'));
        $this->info('Exemples écrits dans '.$dir);

        return self::SUCCESS;
    }
}
