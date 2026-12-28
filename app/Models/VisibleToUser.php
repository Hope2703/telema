<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;

/** Filtre unique de cloisonnement entre hôpitaux, utilisé par toutes les listes. */
trait VisibleToUser
{
    /** @param Builder<static> $query */
    #[Scope]
    protected function visibleTo(Builder $query, User $user): void
    {
        if (! $user->seesAllHospitals()) {
            // -1 : un compte sans hôpital ne voit rien.
            $query->where($this->qualifyColumn('hospital_id'), $user->hospital_id ?? -1);
        }
    }
}
