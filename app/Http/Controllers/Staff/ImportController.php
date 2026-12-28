<?php

namespace App\Http\Controllers\Staff;

use App\Models\Import;
use App\Models\Machine;
use App\Services\MachineCsv;
use App\Services\MachineRegistry;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ImportController
{
    public function create(): Response
    {
        Gate::authorize('create', Machine::class);

        return Inertia::render('Import', ['import' => null]);
    }

    public function template(): HttpResponse
    {
        return response(MachineCsv::template(), 200, ['Content-Type' => 'text/csv; charset=UTF-8', 'Content-Disposition' => 'attachment; filename="modele-machines.csv"']);
    }

    /** Lit et contrôle le fichier. N'écrit aucune machine. */
    public function store(Request $request, MachineCsv $csv): RedirectResponse
    {
        Gate::authorize('create', Machine::class);
        $request->validate(['file' => ['required', 'file', 'max:1024', 'mimes:csv,txt']]);
        $file = $request->file('file');
        [$rows, $errors] = $csv->read((string) file_get_contents($file->getRealPath()), $request->user()->hospital_id);
        $import = Import::query()->create([
            'hospital_id' => $request->user()->hospital_id, 'user_id' => $request->user()->id, 'filename' => mb_substr($file->getClientOriginalName(), 0, 120),
            'rows' => $rows, 'errors' => $errors, 'created_at' => now(),
        ]);

        return redirect('/importer/'.$import->id);
    }

    public function show(Request $request, string $id): Response
    {
        $import = Import::query()->visibleTo($request->user())->findOrFail($id);

        return Inertia::render('Import', ['import' => [
            ...$import->only('id', 'filename', 'rows', 'errors'), 'confirmed' => $import->getAttribute('confirmed_at') !== null,
        ]]);
    }

    public function confirm(Request $request, string $id, MachineRegistry $registry, MachineCsv $csv): RedirectResponse
    {
        Gate::authorize('create', Machine::class);
        $count = DB::transaction(function () use ($request, $id, $registry, $csv) {
            $import = Import::query()->visibleTo($request->user())->lockForUpdate()->findOrFail($id);
            if ($import->getAttribute('confirmed_at')) {
                return 0;
            }
            // Contrôle refait : l'inventaire a pu changer depuis l'aperçu.
            if ($import->errors || ! $import->rows || $csv->check($import->rows, $import->getAttribute('hospital_id'))) {
                return -1;
            }
            foreach ($import->rows as $row) {
                $registry->create(array_diff_key($row, ['line' => 1]), $request->user());
            }
            $import->update(['confirmed_at' => now()]);

            return count($import->rows);
        });

        return match (true) {
            $count === -1 => back()->withErrors(['rule' => 'Le fichier contient encore des erreurs. Rien n\'a été ajouté. Corrigez-le puis envoyez-le de nouveau.']),
            $count === 0 => redirect('/machines')->with('ok', 'Cet import était déjà validé.'),
            default => redirect('/machines')->with('ok', "{$count} machines ajoutées."),
        };
    }
}
