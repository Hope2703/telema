<?php

namespace App\Services;

use App\Enums\MachineType;
use App\Models\Machine;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class MachineCsv
{
    private const COLUMNS = [
        'type' => 'type', 'nom' => 'name', 'marque' => 'brand', 'modele' => 'model', 'numero_serie' => 'serial', 'service' => 'service',
        'mise_en_service' => 'commissioned_on', 'maintenance_jours' => 'maintenance_every_days',
    ];

    private const MAX_ROWS = 1000;

    public static function template(): string
    {
        // BOM et point-virgule : Excel en français ouvre le fichier correctement.
        return "\xEF\xBB\xBF".implode(';', array_keys(self::COLUMNS))."\r\n"
            ."Couveuse;Couveuse A;Mwana;MW-200;EX-0001;Néonatologie;2024-03-15;90\r\n"
            ."Moniteur;Moniteur A;Motema;MT-12;EX-0002;Réanimation;2023-11-02;180\r\n";
    }

    /**
     * @return array{0: list<array<string, mixed>>, 1: list<array{line: int, column: string, message: string}>}
     */
    public function read(string $content, int $hospitalId): array
    {
        $content = preg_replace('/^\xEF\xBB\xBF/', '', $content) ?? '';
        if (! mb_check_encoding($content, 'UTF-8')) {
            $content = mb_convert_encoding($content, 'UTF-8', 'Windows-1252');
        }
        $stream = fopen('php://temp', 'r+');
        fwrite($stream, $content);
        rewind($stream);
        $first = (string) fgets($stream);
        rewind($stream);
        $separator = substr_count($first, ';') >= substr_count($first, ',') ? ';' : ',';

        $header = array_map(fn ($h) => Str::slug((string) $h, '_'), fgetcsv($stream, null, $separator, '"', '') ?: []);
        $missing = array_diff(['type', 'nom', 'marque', 'modele', 'service'], $header);
        if ($missing) {
            return [[], [['line' => 1, 'column' => implode(', ', $missing), 'message' => 'Colonne absente. Partez du modèle à télécharger.']]];
        }

        $rows = [];
        $errors = [];
        $line = 1;
        while (($cells = fgetcsv($stream, null, $separator, '"', '')) !== false) {
            $line++;
            if ($cells === [null] || implode('', $cells) === '') {
                continue;
            }
            if (count($rows) >= self::MAX_ROWS) {
                $errors[] = ['line' => $line, 'column' => 'fichier', 'message' => 'Pas plus de '.self::MAX_ROWS.' lignes par fichier.'];
                break;
            }
            $row = ['line' => $line];
            foreach (self::COLUMNS as $column => $field) {
                $at = array_search($column, $header, true);
                $value = $at === false ? '' : trim((string) ($cells[$at] ?? ''));
                $row[$field] = $value === '' ? null : $value;
            }
            $row['type'] = $this->type((string) $row['type']) ?? $row['type'];
            $rows[] = $row;
        }
        if (! $rows) {
            $errors[] = ['line' => 2, 'column' => 'fichier', 'message' => 'Aucune machine dans ce fichier.'];
        }

        return [$rows, [...$errors, ...$this->check($rows, $hospitalId)]];
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @return list<array{line: int, column: string, message: string}>
     */
    public function check(array $rows, int $hospitalId): array
    {
        $names = array_flip(self::COLUMNS);
        $rules = MachineRegistry::rules($hospitalId);
        // Une seule requête pour les numéros de série, au lieu d'une par ligne.
        array_pop($rules['serial']);
        $taken = Machine::query()->where('hospital_id', $hospitalId)->whereNotNull('serial')->pluck('serial')->flip();
        $seen = [];
        $errors = [];
        foreach ($rows as $row) {
            foreach (Validator::make($row, $rules, [], $names)->errors()->messages() as $field => $messages) {
                $errors[] = ['line' => $row['line'], 'column' => $names[$field] ?? $field, 'message' => $field === 'type' && $row['type'] ? 'Type inconnu : « '.$row['type'].' ».' : $messages[0]];
            }
            if ($serial = $row['serial'] ?? null) {
                if (isset($taken[$serial])) {
                    $errors[] = ['line' => $row['line'], 'column' => 'numero_serie', 'message' => "« {$serial} » existe déjà dans l'inventaire."];
                } elseif (isset($seen[$serial])) {
                    $errors[] = ['line' => $row['line'], 'column' => 'numero_serie', 'message' => "« {$serial} » est déjà à la ligne {$seen[$serial]}."];
                }
                $seen[$serial] ??= $row['line'];
            }
        }

        return $errors;
    }

    private function type(string $value): ?string
    {
        foreach (MachineType::cases() as $type) {
            if (Str::slug($value) === Str::slug($type->label()) || $value === $type->value) {
                return $type->value;
            }
        }

        return null;
    }
}
