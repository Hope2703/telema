<?php

namespace App\Http\Controllers\Staff;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

/** Ce que chacun peut voir et changer sur son propre compte, et le guide de son rôle. */
class ProfileController
{
    public function show(Request $request): Response
    {
        $u = $request->user();

        return Inertia::render('Profile', [
            'profile' => [...$u->only('name', 'email', 'phone', 'notify_email', 'notify_sms'), 'since' => $u->created_at?->toIso8601String(), 'demo' => $u->isDemo()],
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        abort_if(config('telema.showcase') && $request->user()->isDemo(), 403, 'Ce compte de test est partagé par tous les visiteurs : il ne se modifie pas ici.');
        $request->user()->update($request->validate([
            'name' => ['required', 'string', 'max:120'],
            'phone' => ['nullable', 'string', 'max:30', 'regex:/^\+?[0-9 ]{6,}$/'],
        ]));

        return back()->with('ok', 'Profil enregistré.');
    }

    public function password(Request $request): RedirectResponse
    {
        // Le mot de passe des comptes de test est partagé : le changer fermerait la porte aux autres visiteurs.
        abort_if($request->user()->isDemo(), 403, 'Le mot de passe d\'un compte de test ne se change pas.');
        $data = $request->validate(['current_password' => ['required', 'current_password'], 'password' => ['required', 'confirmed', Password::defaults()]]);
        $request->user()->update(['password' => $data['password']]);
        // Les autres appareils sont déconnectés, celui-ci reste ouvert.
        Auth::logoutOtherDevices($data['password']);
        $request->session()->regenerate();

        return back()->with('ok', 'Mot de passe changé.');
    }

    public function guide(): Response
    {
        return Inertia::render('Guide');
    }

    public function guideSeen(Request $request): HttpResponse
    {
        // Un compte de test sert à plusieurs visiteurs : chacun voit le guide une fois.
        $request->session()->put('guide_seen', true);
        if (! $request->user()->isDemo()) {
            $request->user()->forceFill(['guide_seen_at' => now()])->save();
        }

        // L'espace du technicien est une autre application : navigation complète.
        return $request->user()->isTechnician() ? Inertia::location(url('/terrain')) : back();
    }
}
