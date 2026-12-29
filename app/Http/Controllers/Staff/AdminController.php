<?php

namespace App\Http\Controllers\Staff;

use App\Enums\Role;
use App\Models\AccountRequest;
use App\Models\Hospital;
use App\Models\User;
use App\Services\NationalSnapshot;
use App\Services\Settings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Sanctum\PersonalAccessToken;

/** Comptes, hôpitaux, réglages et jetons d'API : l'agence gère les comptes, l'administrateur gère tout. */
class AdminController
{
    public function users(Request $request): Response
    {
        $q = (string) $request->string('q')->limit(80, '');
        $page = User::query()->with('hospital')->when($q, fn ($query) => $query->whereAny(['name', 'email'], 'ilike', "%{$q}%"))->orderBy('name')->paginate(25)->withQueryString();

        return Inertia::render('Users', [
            'page' => ['rows' => collect($page->items())->map(fn (User $u) => [
                'id' => $u->id, 'name' => $u->name, 'email' => $u->email, 'role' => $u->role->value, 'roleLabel' => $u->role->label(), 'hospital' => $u->hospital?->name,
                'hospital_id' => $u->hospital_id, 'phone' => $u->phone, 'active' => $u->is_active, 'me' => $u->is($request->user()), 'locked' => $u->isAdmin() && ! $request->user()->isAdmin(),
            ]), 'current' => $page->currentPage(), 'last' => $page->lastPage(), 'total' => $page->total()],
            'q' => $q, 'hospitals' => Hospital::query()->orderBy('name')->get(['id', 'name']),
            'requests' => AccountRequest::query()->with('hospital:id,name')->where('status', 'pending')->oldest()->get()->map(fn (AccountRequest $r) => [
                ...$r->only('id', 'name', 'email', 'phone', 'hospital_id', 'message'), 'roleLabel' => $r->role->label(), 'hospital' => $r->hospital->name ?? $r->hospital_name, 'at' => $r->created_at?->toIso8601String(),
            ]),
            'roles' => array_map(fn (Role $r) => ['value' => $r->value, 'label' => $r->label()], $this->assignable($request)),
        ]);
    }

    public function storeUser(Request $request): RedirectResponse
    {
        $user = User::query()->create([...$this->userData($request), 'password' => Str::random(48), 'is_active' => true]);

        return back()->with('ok', "Compte créé pour {$user->name}.")->with('secret', self::invite($user));
    }

    public function updateUser(Request $request, User $user): RedirectResponse
    {
        $this->protectAdmins($request, $user);
        $data = $this->userData($request, $user);
        $active = $request->boolean('active');
        if ($user->is($request->user()) && (! $active || $data['role'] !== $user->role->value)) {
            return back()->withErrors(['rule' => 'Vous ne pouvez pas retirer vos propres droits.']);
        }
        $user->update([...$data, 'is_active' => $active]);
        if (! $active) {
            $user->tokens()->delete();
            DB::table('sessions')->where('user_id', $user->id)->delete();
        }

        return back()->with('ok', 'Compte enregistré.');
    }

    public function inviteUser(Request $request, User $user): RedirectResponse
    {
        $this->protectAdmins($request, $user);

        return back()->with('ok', "Nouveau lien pour {$user->name}.")->with('secret', self::invite($user));
    }

    /** Sans cette règle, l'agence pourrait se fabriquer un lien de mot de passe d'administrateur. */
    private function protectAdmins(Request $request, User $target): void
    {
        abort_if($target->isAdmin() && ! $request->user()->isAdmin(), 403, 'Seul un administrateur modifie un compte administrateur.');
        // En ligne, un visiteur ne doit pas pouvoir fermer la porte aux suivants.
        abort_if(config('telema.showcase') && $target->isDemo(), 403, 'Ce compte de test est partagé par tous les visiteurs : il ne se modifie pas ici.');
    }

    /** @return list<Role> */
    private function assignable(Request $request): array
    {
        return array_values(array_filter(Role::cases(), fn (Role $r) => $r !== Role::Admin || $request->user()->isAdmin()));
    }

    /** Lien à usage unique pour choisir son mot de passe : envoyé par e-mail et montré une fois. */
    public static function invite(User $user): string
    {
        $token = Password::broker()->createToken($user);
        $user->sendPasswordResetNotification($token);

        return url('/mot-de-passe/'.$token.'?email='.urlencode($user->email));
    }

    /** @return array<string, mixed> */
    private function userData(Request $request, ?User $user = null): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190', Rule::unique('users')->ignore($user)],
            'role' => ['required', Rule::enum(Role::class)->only($this->assignable($request))],
            'hospital_id' => ['nullable', 'required_unless:role,agency,admin', 'integer', 'exists:hospitals,id'],
            'phone' => ['nullable', 'string', 'max:30', 'regex:/^\+?[0-9 ]{6,}$/'],
        ]);
        if (Role::from($data['role'])->isNational()) {
            $data['hospital_id'] = null;
        }

        return $data;
    }

    public function hospitals(): Response
    {
        return Inertia::render('Hospitals', [
            'hospitals' => Hospital::query()->withCount('machines')->orderBy('name')->get()->map(fn (Hospital $h) => [
                ...$h->only('id', 'name', 'province_code', 'city', 'commune', 'lat', 'lng', 'phone'), 'machines' => $h->getAttribute('machines_count'),
            ]),
            'provinces' => NationalSnapshot::provinces(), 'communes' => NationalSnapshot::communes(),
        ]);
    }

    public function saveHospital(Request $request, ?Hospital $hospital = null): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120', Rule::unique('hospitals')->ignore($hospital)],
            'province_code' => ['required', Rule::in(array_column(NationalSnapshot::provinces(), 'value'))],
            'city' => ['required', 'string', 'max:80'],
            'commune' => ['nullable', 'required_if:province_code,'.NationalSnapshot::KINSHASA, Rule::in(NationalSnapshot::communes())],
            // Limites de la RDC : évite d'inverser latitude et longitude.
            'lat' => ['required', 'numeric', 'between:-13.6,5.5'],
            'lng' => ['required', 'numeric', 'between:12,31.4'],
            'phone' => ['nullable', 'string', 'max:30', 'regex:/^\+?[0-9 ]{6,}$/'],
        ]);
        if ($data['province_code'] !== NationalSnapshot::KINSHASA) {
            $data['commune'] = null;
        }
        $hospital ? $hospital->update($data) : Hospital::query()->create($data);

        return back()->with('ok', 'Hôpital enregistré.');
    }

    public function settings(Settings $settings): Response
    {
        return Inertia::render('Settings', ['settings' => array_intersect_key($settings->all(), config('telema.defaults'))]);
    }

    public function saveSettings(Request $request, Settings $settings): RedirectResponse
    {
        $settings->save($request->validate([
            'escalation_manager_minutes' => ['required', 'integer', 'between:1,1440'],
            'escalation_agency_minutes' => ['required', 'integer', 'gt:escalation_manager_minutes', 'max:10080'],
            'stale_after_days' => ['required', 'integer', 'between:1,90'],
            'recurrence_count' => ['required', 'integer', 'between:2,20'],
            'recurrence_days' => ['required', 'integer', 'between:7,365'],
            'sister_count' => ['required', 'integer', 'between:1,10'],
            'emergency_phone' => ['nullable', 'string', 'max:30', 'regex:/^\+?[0-9 ]{3,}$/'],
            'retention_months' => ['required', 'integer', 'between:3,120'],
        ]));

        return back()->with('ok', 'Réglages enregistrés.');
    }

    public function tokens(Request $request): Response
    {
        return Inertia::render('ApiTokens', [
            'tokens' => PersonalAccessToken::query()->latest('id')->get()->map(fn (PersonalAccessToken $t) => [
                'id' => $t->getKey(), 'name' => $t->getAttribute('name'), 'abilities' => $t->getAttribute('abilities'),
                'last_used_at' => $t->getAttribute('last_used_at')?->toIso8601String(), 'expires_at' => $t->getAttribute('expires_at')?->toIso8601String(),
            ]),
            'abilities' => self::ABILITIES,
        ]);
    }

    public const ABILITIES = ['machines:read' => 'Lire les machines et leur export FHIR', 'hospitals:read' => 'Lire les hôpitaux et leur disponibilité', 'incidents:read' => 'Lire les pannes'];

    public function createToken(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80'], 'abilities' => ['required', 'array', 'min:1'], 'abilities.*' => [Rule::in(array_keys(self::ABILITIES))],
            'days' => ['required', 'integer', 'between:1,365'],
        ]);
        $token = $request->user()->createToken($data['name'], array_values($data['abilities']), now()->addDays((int) $data['days']));

        return back()->with('ok', 'Jeton créé. Copiez-le maintenant : il ne sera plus affiché.')->with('secret', $token->plainTextToken);
    }

    public function revokeToken(int $id): RedirectResponse
    {
        PersonalAccessToken::query()->whereKey($id)->delete();

        return back()->with('ok', 'Jeton supprimé.');
    }
}
