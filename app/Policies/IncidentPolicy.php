<?php

namespace App\Policies;

use App\Models\Incident;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class IncidentPolicy
{
    public function view(User $user, Incident $incident): Response
    {
        return $user->canSeeHospital($incident->hospital_id) ? Response::allow() : Response::denyAsNotFound();
    }

    /** Confirmer, assigner, rejeter, vérifier, rouvrir. */
    public function manage(User $user, Incident $incident): Response
    {
        if (! $user->canSeeHospital($incident->hospital_id)) {
            return Response::denyAsNotFound();
        }

        return $user->isManager() ? Response::allow() : Response::deny('Cette action revient au responsable de l\'hôpital.');
    }

    public function work(User $user, Incident $incident): Response
    {
        if (! $user->canSeeHospital($incident->hospital_id)) {
            return Response::denyAsNotFound();
        }

        return $user->isTechnician() ? Response::allow() : Response::deny('Cette action revient au technicien.');
    }
}
