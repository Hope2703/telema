<?php

namespace App\Services;

use App\Enums\AlertType;
use App\Enums\IncidentStatus;
use App\Enums\Role;
use App\Enums\Severity;
use App\Models\AccountRequest;
use App\Models\Alert;
use App\Models\Incident;
use App\Models\User;
use App\Notifications\TelemaNotification;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\Notification;

/** Décide qui est prévenu, et de quoi. */
class Notifier
{
    public function reported(Incident $incident): void
    {
        $machine = $incident->machine;
        $urgent = $machine->type->isVital() && $incident->severity === Severity::Down;
        $what = $incident->severity === Severity::Down ? 'ne marche plus' : 'marche mal';
        $this->send($this->staff($incident->hospital_id, [Role::Technician, Role::Manager]), new TelemaNotification(
            "{$machine->name} {$what}",
            "{$machine->service} · {$incident->symptom->label()} · suivi {$incident->ref}",
            '/pannes/'.$incident->ref, $urgent,
        ));
    }

    public function transitioned(Incident $incident, IncidentStatus $from, IncidentStatus $to, User $by): void
    {
        $name = $incident->machine->name;
        [$to_, $title] = match ($to) {
            IncidentStatus::Assigned => [User::query()->whereKey($incident->assigned_to)->get(), "Intervention pour vous : {$name}"],
            IncidentStatus::Repaired => [$this->staff($incident->hospital_id, [Role::Manager]), "{$name} : réparation à vérifier"],
            IncidentStatus::Reopened => [User::query()->whereKey($incident->assigned_to)->get(), "{$name} : panne rouverte"],
            default => [null, null],
        };
        if ($to_ && $title) {
            $this->send($to_->reject(fn (User $u) => $u->is($by)), new TelemaNotification(
                $title, "{$incident->machine->service} · suivi {$incident->ref}", '/pannes/'.$incident->ref,
            ));
        }
    }

    public function conflicted(Incident $incident): void
    {
        $this->send($this->staff($incident->hospital_id, [Role::Manager]), new TelemaNotification(
            "{$incident->machine->name} : deux versions à départager",
            'Une action faite hors ligne ne correspond plus à l\'état de la panne.', '/pannes/'.$incident->ref,
        ));
    }

    public function maintenanceDue(User $user, int $late, int $soon): void
    {
        $this->send(collect([$user]), new TelemaNotification(
            'Maintenance préventive', "{$late} en retard, {$soon} à faire dans les 7 jours.", '/maintenance',
        ));
    }

    /** Une demande de compte attend : l'agence est prévenue, ou l'administrateur s'il n'y a pas encore d'agence. */
    public function accountRequested(AccountRequest $request): void
    {
        $who = $this->agency();
        $who = $who->isNotEmpty() ? $who : User::query()->where('role', Role::Admin)->where('is_active', true)->get();
        $this->send($who, new TelemaNotification(
            "Demande de compte : {$request->name}", $request->role->label().', '.($request->hospital->name ?? $request->hospital_name).'.', '/comptes',
        ));
    }

    public function alerted(Alert $alert): void
    {
        $who = match ($alert->type) {
            AlertType::LastStanding => $this->staff($alert->hospital_id, [Role::Manager])->merge($this->agency()),
            AlertType::EscalationAgency => $this->agency(),
            default => $this->staff($alert->hospital_id, [Role::Manager]),
        };
        $this->send($who, new TelemaNotification(
            $alert->type->label(), $alert->message.' '.$alert->hospital->name.'.', '/alertes#alerte-'.$alert->id, $alert->level !== 'info',
        ));
    }

    /**
     * @param  list<Role>  $roles
     * @return Collection<int, User>
     */
    private function staff(int $hospitalId, array $roles): Collection
    {
        return User::query()->where('hospital_id', $hospitalId)->whereIn('role', $roles)->where('is_active', true)->get();
    }

    /** @return Collection<int, User> */
    private function agency(): Collection
    {
        return User::query()->where('role', Role::Agency)->where('is_active', true)->get();
    }

    /** @param iterable<User> $users */
    private function send(iterable $users, TelemaNotification $notification): void
    {
        Notification::send($users, $notification);
    }
}
