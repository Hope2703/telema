<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Http\Controllers\Staff\AdminController;
use App\Models\AccountRequest;
use App\Models\Hospital;
use App\Models\User;
use App\Notifications\AccountRefused;
use App\Services\Notifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Demander un compte, puis décider. Personne n'obtient un accès sans l'accord de l'agence ou de l'administrateur. */
class AccountRequestController
{
    // L'agence et l'administrateur ne se demandent pas ici.
    private const ROLES = [Role::Manager, Role::Technician];

    public function create(): Response
    {
        return Inertia::render('AskAccount', [
            // Hors démonstration, la liste des hôpitaux n'est pas publique : la personne écrit le nom du sien.
            'hospitals' => config('telema.demo_mode') ? Hospital::query()->orderBy('name')->get(['id', 'name', 'city', 'commune']) : [],
            'roles' => array_map(fn (Role $r) => ['value' => $r->value, 'label' => $r->label()], self::ROLES),
        ]);
    }

    public function store(Request $request, Notifier $notifier): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190'],
            'phone' => ['nullable', 'string', 'max:30', 'regex:/^\+?[0-9 ]{6,}$/'],
            'role' => ['required', Rule::enum(Role::class)->only(self::ROLES)],
            // Sans la liste, un numéro d'hôpital n'a pas à venir d'ici : il servirait à deviner lesquels existent.
            'hospital_id' => config('telema.demo_mode') ? ['nullable', 'integer', 'exists:hospitals,id'] : ['prohibited'],
            'hospital_name' => ['nullable', 'required_without:hospital_id', 'string', 'max:120'],
            'message' => ['nullable', 'string', 'max:500'],
        ], ['hospital_name.required_without' => 'Choisissez votre hôpital, ou écrivez son nom.']);
        $data['email'] = mb_strtolower($data['email']);
        // Deux envois de la même personne : la demande est mise à jour, pas doublée.
        $asked = AccountRequest::query()->updateOrCreate(['email' => $data['email'], 'status' => 'pending'], $data);
        if ($asked->wasRecentlyCreated) {
            $notifier->accountRequested($asked);
        }

        // Même réponse si l'adresse a déjà un compte : on ne révèle pas qui est inscrit.
        return back()->with('ok', 'Demande envoyée.');
    }

    public function accept(Request $request, AccountRequest $accountRequest): RedirectResponse
    {
        $hospital = $request->validate(['hospital_id' => ['required', 'integer', 'exists:hospitals,id']])['hospital_id'];
        $user = DB::transaction(function () use ($request, $accountRequest, $hospital) {
            $r = AccountRequest::query()->lockForUpdate()->findOrFail($accountRequest->id);
            if ($r->status !== 'pending') {
                return 'Cette demande a déjà reçu une réponse.';
            }
            if (User::query()->where('email', $r->email)->exists()) {
                return 'Cette adresse a déjà un compte. Refusez la demande, ou envoyez un nouveau lien depuis la liste.';
            }
            $r->update(['status' => 'accepted', 'decided_by' => $request->user()->id, 'decided_at' => now()]);

            return User::query()->create([...$r->only('name', 'email', 'phone', 'role'), 'hospital_id' => $hospital, 'password' => Str::random(48), 'is_active' => true]);
        });
        if (is_string($user)) {
            return back()->withErrors(['rule' => $user]);
        }

        return back()->with('ok', "Compte créé pour {$user->name}.")->with('secret', AdminController::invite($user));
    }

    public function refuse(Request $request, AccountRequest $accountRequest): RedirectResponse
    {
        $reason = $request->validate(['reason' => ['nullable', 'string', 'max:250']])['reason'] ?? null;
        $done = AccountRequest::query()->whereKey($accountRequest->id)->where('status', 'pending')
            ->update(['status' => 'refused', 'reason' => $reason, 'decided_by' => $request->user()->id, 'decided_at' => now()]);
        if (! $done) {
            return back()->withErrors(['rule' => 'Cette demande a déjà reçu une réponse.']);
        }
        $accountRequest->notify(new AccountRefused($reason));

        return back()->with('ok', "Demande refusée. {$accountRequest->name} est prévenu par e-mail.");
    }
}
