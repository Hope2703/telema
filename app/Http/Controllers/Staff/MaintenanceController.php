<?php

namespace App\Http\Controllers\Staff;

use App\Enums\MachineStatus;
use App\Models\Machine;
use App\Services\JournalWriter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class MaintenanceController
{
    public function index(Request $request): Response
    {
        $machines = Machine::query()->visibleTo($request->user())->with('hospital')->where('status', '!=', MachineStatus::Retired)
            ->whereNotNull('next_maintenance_on')->orderBy('next_maintenance_on')->limit(200)->get();

        return Inertia::render('Maintenance', [
            'machines' => $machines->map(fn (Machine $m) => [
                'id' => $m->id, 'name' => $m->name, 'type' => $m->type->value, 'status' => $m->status->value, 'service' => $m->service, 'hospital' => $m->hospital->name,
                'every' => $m->maintenance_every_days, 'next' => $m->next_maintenance_on?->toDateString(), 'days' => (int) today()->diffInDays($m->next_maintenance_on, false),
            ]),
            'canManage' => $request->user()->isManager(),
        ]);
    }

    public function done(Request $request, Machine $machine, JournalWriter $journal): RedirectResponse
    {
        Gate::authorize('update', $machine);
        $data = $request->validate(['done_on' => ['required', 'date_format:Y-m-d', 'before_or_equal:today'], 'note' => ['nullable', 'string', 'max:500']]);
        DB::transaction(function () use ($request, $machine, $data, $journal) {
            $day = Carbon::parse($data['done_on']);
            $machine->maintenances()->create([...$data, 'user_id' => $request->user()->id, 'created_at' => now()]);
            $machine->update(['next_maintenance_on' => $machine->maintenance_every_days ? $day->copy()->addDays($machine->maintenance_every_days) : null, 'maintenance_reminded_for' => null]);
            $journal->write($machine, 'maintenance', $request->user(), data: array_filter(['note' => $data['note'] ?? null]), at: $day->isToday() ? now() : $day);
        });

        return back()->with('ok', 'Maintenance enregistrée. Prochaine date calculée.');
    }
}
