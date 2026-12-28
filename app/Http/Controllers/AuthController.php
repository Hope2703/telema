<?php

namespace App\Http\Controllers;

use App\Models\Machine;
use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class AuthController
{
    public function home(): Response
    {
        return Inertia::render('Home', ['demoToken' => config('telema.demo_mode') ? Machine::query()->where('type', 'incubator')->where('status', 'in_service')->orderBy('id')->value('token') : null]);
    }

    public function show(): Response
    {
        return Inertia::render('Login', ['accounts' => config('telema.demo_mode') ? $this->demoAccounts() : []]);
    }

    /** @return list<array{id: int, name: string, role: string, place: string}> */
    private function demoAccounts(): array
    {
        return User::query()->with('hospital')->whereIn('email', ['agence@demo.telema.test', 'responsable1@demo.telema.test', 'technicien1@demo.telema.test', 'responsable2@demo.telema.test'])
            ->orderBy('id')->get()->map(fn (User $u) => [
                'id' => $u->id, 'name' => $u->name, 'role' => $u->role->label(), 'roleKey' => $u->role->value, 'place' => $u->hospital->name ?? 'Tous les hôpitaux',
            ])->all();
    }

    public function login(Request $request): RedirectResponse
    {
        $data = $request->validate(['email' => ['required', 'email'], 'password' => ['required', 'string']]);
        if (! Auth::attempt([...$data, 'is_active' => true], $request->boolean('remember'))) {
            throw ValidationException::withMessages(['email' => 'E-mail ou mot de passe incorrect.']);
        }

        return $this->enter($request);
    }

    /** Un clic, seulement si DEMO_MODE=true, et seulement pour les comptes fictifs. */
    public function demoLogin(Request $request): RedirectResponse
    {
        $user = User::query()->where('email', 'like', '%@demo.telema.test')->where('is_active', true)->findOrFail($request->integer('id'));
        Auth::login($user);

        return $this->enter($request);
    }

    private function enter(Request $request): RedirectResponse
    {
        $request->session()->regenerate();
        /** @var User $user */
        $user = $request->user();

        return redirect()->intended($user->homePath());
    }

    public function logout(Request $request): RedirectResponse
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }

    public function forgot(): Response
    {
        return Inertia::render('Forgot');
    }

    public function sendLink(Request $request): RedirectResponse
    {
        $request->validate(['email' => ['required', 'email']]);
        Password::sendResetLink($request->only('email'));

        // Même réponse dans tous les cas : on ne révèle pas quels comptes existent.
        return back()->with('ok', 'Si ce compte existe, un lien vient d\'être envoyé.');
    }

    public function reset(Request $request, string $token): Response
    {
        return Inertia::render('Reset', ['token' => $token, 'email' => $request->query('email', '')]);
    }

    public function storeReset(Request $request): RedirectResponse
    {
        $request->validate(['token' => 'required', 'email' => ['required', 'email'], 'password' => ['required', 'confirmed', PasswordRule::defaults()]]);
        $status = Password::reset($request->only('email', 'password', 'password_confirmation', 'token'), function (User $user, string $password) {
            $user->forceFill(['password' => $password, 'remember_token' => null])->save();
            event(new PasswordReset($user));
        });
        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['email' => 'Ce lien n\'est plus valable. Demandez-en un nouveau.']);
        }

        return redirect('/connexion')->with('ok', 'Mot de passe enregistré. Connectez-vous.');
    }
}
