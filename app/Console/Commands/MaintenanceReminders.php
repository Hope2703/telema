<?php

namespace App\Console\Commands;

use App\Enums\Role;
use App\Models\Machine;
use App\Models\User;
use App\Services\Notifier;
use Illuminate\Console\Command;

class MaintenanceReminders extends Command
{
    protected $signature = 'telema:maintenance';

    protected $description = 'Rappelle aux responsables les maintenances proches ou en retard, une fois par échéance';

    public function handle(Notifier $notifier): int
    {
        $due = Machine::query()->whereDate('next_maintenance_on', '<=', today()->addDays(7))
            ->where(fn ($q) => $q->whereNull('maintenance_reminded_for')->orWhereColumn('maintenance_reminded_for', '!=', 'next_maintenance_on'))->get()->groupBy('hospital_id');
        foreach ($due as $hospitalId => $machines) {
            $late = $machines->filter(fn (Machine $m) => $m->next_maintenance_on?->lt(today()))->count();
            foreach (User::query()->where('hospital_id', $hospitalId)->where('role', Role::Manager)->where('is_active', true)->get() as $manager) {
                $notifier->maintenanceDue($manager, $late, $machines->count() - $late);
            }
            $machines->each(fn (Machine $m) => $m->update(['maintenance_reminded_for' => $m->next_maintenance_on]));
        }
        $this->info($due->count().' hôpital(aux) prévenu(s).');

        return self::SUCCESS;
    }
}
