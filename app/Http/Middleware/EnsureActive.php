<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/** Un compte désactivé, ou un compte de test hors démonstration, perd l'accès tout de suite, même avec une session ou un jeton ouvert. */
class EnsureActive
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user() && (! $request->user()->is_active || User::demoIsClosed($request->user()->email))) {
            if ($request->hasSession()) {
                Auth::guard('web')->logout();
                $request->session()->invalidate();
            }
            abort(401, 'Ce compte est désactivé.');
        }

        return $next($request);
    }
}
