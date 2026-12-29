<?php

namespace App\Http\Middleware;

use App\Models\AccountRequest;
use App\Models\Alert;
use App\Models\Incident;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    /** @return array<string, mixed> */
    public function share(Request $request): array
    {
        /** @var ?User $user */
        $user = $request->user();

        return [
            ...parent::share($request),
            'auth' => $user ? [
                'name' => $user->name,
                'role' => $user->role->value,
                'roleLabel' => $user->role->label(),
                'hospital' => $user->hospital?->only('id', 'name'),
                'email' => $user->email,
                'unread' => fn () => $user->unreadNotifications()->count(),
            ] : null,
            // Le guide s'ouvre à la première connexion.
            'guide' => fn () => $user !== null && $user->needsGuide(),
            // Compteurs du menu.
            'counts' => fn () => $user && ! $user->isTechnician() ? [
                '/pannes' => Incident::query()->visibleTo($user)->open()->count(),
                '/alertes' => Alert::query()->visibleTo($user)->whereNull('resolved_at')->whereIn('level', ['max', 'high'])->count(),
                '/comptes' => $user->seesAllHospitals() ? AccountRequest::query()->where('status', 'pending')->count() : 0,
            ] : [],
            'flash' => ['ok' => fn () => $request->session()->get('ok'), 'secret' => fn () => $request->session()->get('secret')],
            'demo' => (bool) config('telema.demo_mode'),
            'reverb' => config('broadcasting.connections.reverb.public'),
        ];
    }
}
