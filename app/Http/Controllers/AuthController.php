<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Models\Hospital;
use App\Models\Machine;
use App\Models\User;
use App\Services\DemoWorld;
use App\Services\Trends;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class AuthController
{
    public function home(Trends $trends): Response
    {
        $demo = (bool) config('telema.demo_mode');

        return Inertia::render('Home', [
            'demoToken' => $demo ? Machine::query()->where('type', 'incubator')->where('status', 'in_service')->orderBy('id')->value('token') : null,
            'trends' => $demo ? $trends->build(null) : null,
            // La liste des hôpitaux n'est publique que dans la démonstration, où tout est fictif.
            'hospitals' => $demo ? Hospital::query()->orderBy('id')->get(['id', 'name', 'city', 'commune', 'province_code', 'lat', 'lng']) : [],
        ]);
    }

    public function show(): Response
    {
        return Inertia::render('Login', ['accounts' => config('telema.demo_mode') ? $this->demoAccounts() : [], 'password' => config('telema.demo_mode') ? config('telema.demo_password') : null]);
    }

    /** @return list<array{id: int, email: string, name: string, role: string, place: string}> */
    private function demoAccounts(): array
    {
        return User::query()->with('hospital')->where('email', 'like', '%'.DemoWorld::EMAIL_DOMAIN)->where('is_active', true)
            ->when(config('telema.showcase'), fn ($q) => $q->where('role', '!=', Role::Admin))
            ->orderByRaw("array_position(array['admin','agency','manager','technician'], role::text)")->orderBy('hospital_id')->orderBy('id')->get()->map(fn (User $u) => [
                'id' => $u->id, 'email' => $u->email, 'name' => $u->name, 'role' => $u->role->label(), 'roleKey' => $u->role->value, 'place' => $u->hospital->name ?? 'Tous les hôpitaux',
            ])->all();
    }

    public function login(Request $request): HttpResponse
    {
        $data = $request->validate(['email' => ['required', 'email'], 'password' => ['required', 'string']]);
        // Le mot de passe des comptes de test est public : hors démonstration, ils sont fermés.
        $closed = User::demoIsClosed(mb_strtolower($data['email']));
        if ($closed || ! Auth::attempt([...$data, 'is_active' => true], $request->boolean('remember'))) {
            throw ValidationException::withMessages(['email' => 'E-mail ou mot de passe incorrect.']);
        }

        return $this->enter($request);
    }

    /** Un clic, seulement si DEMO_MODE=true, et seulement pour les comptes fictifs. */
    public function demoLogin(Request $request): HttpResponse
    {
        $user = User::query()->where('email', 'like', '%'.DemoWorld::EMAIL_DOMAIN)->where('is_active', true)->findOrFail($request->integer('id'));
        abort_if(User::demoIsClosed($user->email), 404);
        Auth::login($user);

        return $this->enter($request);
    }

    private function enter(Request $request): HttpResponse
    {
        $request->session()->regenerate();
        /** @var User $user */
        $user = $request->user();

        // Navigation complète : l'espace du technicien est une autre application que celle de la page de connexion.
        return Inertia::location(redirect()->intended($user->isTechnician() && $user->needsGuide() ? '/guide' : $user->homePath())->getTargetUrl());
    }

    public function logout(Request $request): RedirectResponse
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        // Le bouton « précédent » ne doit pas remontrer les pages du compte.
        Inertia::clearHistory();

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
