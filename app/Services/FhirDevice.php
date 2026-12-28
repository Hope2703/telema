<?php

namespace App\Services;

use App\Enums\MachineStatus;
use App\Enums\MachineType;
use App\Models\Machine;

/**
 * Ressource Device de HL7 FHIR R4 (4.0.1) : https://hl7.org/fhir/R4/device.html
 *
 * Device.status dit si l'appareil existe encore pour l'hôpital, pas s'il est en panne.
 * « inactive » est donc réservé aux machines réformées. L'état de marche passe par une extension.
 */
class FhirDevice
{
    public static function base(): string
    {
        return rtrim((string) config('app.url'), '/').'/fhir';
    }

    /** @return array<string, mixed> */
    public function build(Machine $machine): array
    {
        $machine->loadMissing('hospital');
        $base = self::base();
        $retired = $machine->status === MachineStatus::Retired;

        return array_filter([
            'resourceType' => 'Device',
            'id' => 'machine-'.$machine->id,
            'meta' => ['lastUpdated' => $machine->updated_at?->toIso8601String()],
            'text' => [
                'status' => 'generated',
                'div' => '<div xmlns="http://www.w3.org/1999/xhtml">'.e($machine->name.' — '.$machine->hospital->name.' — '.$machine->status->label()).'</div>',
            ],
            'contained' => [[
                'resourceType' => 'Organization',
                'id' => 'hospital',
                'identifier' => [['system' => $base.'/hospital-id', 'value' => (string) $machine->hospital_id]],
                'name' => $machine->hospital->name,
            ]],
            'extension' => [[
                'url' => $base.'/StructureDefinition/operational-state',
                'valueCode' => str_replace('_', '-', $machine->status->value),
            ]],
            'identifier' => [['use' => 'official', 'system' => $base.'/machine-code', 'value' => $machine->short_code]],
            'status' => $retired ? 'inactive' : 'active',
            'manufacturer' => $machine->brand,
            'serialNumber' => $machine->serial,
            'deviceName' => [['name' => $machine->name, 'type' => 'user-friendly-name'], ['name' => $machine->brand.' '.$machine->model, 'type' => 'model-name']],
            'modelNumber' => $machine->model,
            'type' => ['coding' => [['system' => $base.'/CodeSystem/machine-type', 'code' => str_replace('_', '-', $machine->type->value), 'display' => $machine->type->label()]], 'text' => $machine->type->label()],
            'owner' => ['reference' => '#hospital', 'display' => $machine->hospital->name],
        ], fn ($v) => $v !== null);
    }

    /**
     * Définition publique de l'extension : sans elle, personne ne peut comprendre l'état de marche.
     *
     * @return array<string, mixed>
     */
    public static function stateDefinition(): array
    {
        $url = self::base().'/StructureDefinition/operational-state';

        return [
            'resourceType' => 'StructureDefinition', 'id' => 'operational-state', 'url' => $url, 'version' => '1.0.0', 'name' => 'OperationalState',
            'title' => 'État de marche de la machine', 'status' => 'draft', 'experimental' => true, 'date' => '2026-12-28',
            'description' => 'État de marche constaté sur le terrain. Distinct de Device.status, qui ne décrit pas une panne.',
            'fhirVersion' => '4.0.1', 'kind' => 'complex-type', 'abstract' => false, 'context' => [['type' => 'element', 'expression' => 'Device']],
            'type' => 'Extension', 'baseDefinition' => 'http://hl7.org/fhir/StructureDefinition/Extension', 'derivation' => 'constraint',
            'differential' => ['element' => [
                ['id' => 'Extension', 'path' => 'Extension', 'short' => 'État de marche', 'definition' => 'État de marche constaté sur le terrain.', 'max' => '1'],
                ['id' => 'Extension.extension', 'path' => 'Extension.extension', 'max' => '0'],
                ['id' => 'Extension.url', 'path' => 'Extension.url', 'fixedUri' => $url],
                ['id' => 'Extension.value[x]', 'path' => 'Extension.value[x]', 'min' => 1, 'type' => [['code' => 'code']],
                    'binding' => ['strength' => 'required', 'valueSet' => self::base().'/ValueSet/operational-state']],
            ]],
        ];
    }

    /** @return array<string, mixed> */
    public static function codeSystem(string $id): ?array
    {
        $concepts = match ($id) {
            'operational-state' => array_map(fn (MachineStatus $s) => ['code' => str_replace('_', '-', $s->value), 'display' => $s->label()], MachineStatus::cases()),
            'machine-type' => array_map(fn (MachineType $t) => ['code' => str_replace('_', '-', $t->value), 'display' => $t->label()], MachineType::cases()),
            default => null,
        };

        return $concepts === null ? null : [
            'resourceType' => 'CodeSystem', 'id' => $id, 'url' => self::base().'/CodeSystem/'.$id, 'version' => '1.0.0', 'name' => str_replace(' ', '', ucwords(str_replace('-', ' ', $id))),
            'title' => $id === 'machine-type' ? 'Types de machines' : 'États de marche', 'status' => 'draft', 'experimental' => true, 'date' => '2026-12-28',
            'description' => 'Codes utilisés par la démonstration Telema.', 'caseSensitive' => true, 'content' => 'complete', 'count' => count($concepts), 'concept' => $concepts,
        ];
    }

    /** @return array<string, mixed> */
    public static function valueSet(): array
    {
        return [
            'resourceType' => 'ValueSet', 'id' => 'operational-state', 'url' => self::base().'/ValueSet/operational-state', 'version' => '1.0.0', 'name' => 'OperationalState',
            'title' => 'États de marche', 'status' => 'draft', 'experimental' => true, 'date' => '2026-12-28', 'description' => 'Tous les états de marche possibles.',
            'compose' => ['include' => [['system' => self::base().'/CodeSystem/operational-state']]],
        ];
    }
}
