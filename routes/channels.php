<?php

use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('national', fn (User $user) => $user->is_active && $user->seesAllHospitals());
Broadcast::channel('hospital.{id}', fn (User $user, int $id) => $user->is_active && $user->canSeeHospital($id));
