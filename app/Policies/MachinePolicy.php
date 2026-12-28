<?php

namespace App\Policies;

use App\Models\Machine;
use App\Models\User;
use Illuminate\Auth\Access\Response;

/** 404 plutôt que 403 : un responsable n'apprend même pas que la machine d'un autre hôpital existe. */
class MachinePolicy
{
    public function view(User $user, Machine $machine): Response
    {
        return $user->canSeeHospital($machine->hospital_id) ? Response::allow() : Response::denyAsNotFound();
    }

    public function create(User $user): bool
    {
        return $user->isManager() && $user->hospital_id !== null;
    }

    public function update(User $user, Machine $machine): Response
    {
        if (! $user->canSeeHospital($machine->hospital_id)) {
            return Response::denyAsNotFound();
        }

        return $user->isManager() ? Response::allow() : Response::deny('Seul le responsable de l\'hôpital modifie ses machines.');
    }
}
