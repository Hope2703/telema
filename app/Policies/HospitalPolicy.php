<?php

namespace App\Policies;

use App\Models\Hospital;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class HospitalPolicy
{
    public function view(User $user, Hospital $hospital): Response
    {
        return $user->canSeeHospital($hospital->id) ? Response::allow() : Response::denyAsNotFound();
    }
}
