<?php

namespace App\Http\Controllers\Staff;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;
use Inertia\Inertia;
use Inertia\Response;

class AccountController
{
    public function notifications(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('Notifications', [
            'items' => $user->notifications()->limit(60)->get()->map(fn (DatabaseNotification $n) => [
                'id' => $n->id, ...$n->data, 'at' => $n->created_at?->toIso8601String(), 'read' => $n->read_at !== null,
            ]),
            'prefs' => $user->only('notify_email', 'notify_sms'), 'phone' => $user->phone,
        ]);
    }

    public function open(Request $request, string $id): RedirectResponse
    {
        $n = $request->user()->notifications()->findOrFail($id);
        $n->markAsRead();
        $path = (string) ($n->data['path'] ?? '/');
        // Le technicien travaille dans l'application de terrain.
        if ($request->user()->isTechnician()) {
            $path = '/terrain'.(str_starts_with($path, '/pannes/') ? '/panne/'.basename($path) : '');
        }

        return redirect($path);
    }

    public function readAll(Request $request): RedirectResponse
    {
        $request->user()->unreadNotifications()->update(['read_at' => now()]);

        return back();
    }

    public function preferences(Request $request): RedirectResponse
    {
        $request->user()->update($request->validate(['notify_email' => ['required', 'boolean'], 'notify_sms' => ['required', 'boolean']]));

        return back()->with('ok', 'Préférences enregistrées.');
    }
}
