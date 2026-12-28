<?php

namespace App\Http\Middleware;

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
                'unread' => fn () => $user->unreadNotifications()->count(),
            ] : null,
            'flash' => ['ok' => fn () => $request->session()->get('ok'), 'secret' => fn () => $request->session()->get('secret')],
            'demo' => (bool) config('telema.demo_mode'),
            'reverb' => config('broadcasting.connections.reverb.public'),
        ];
    }
}
