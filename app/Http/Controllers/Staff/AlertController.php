<?php

namespace App\Http\Controllers\Staff;

use App\Models\Alert;
use App\Services\NationalSnapshot;
use App\Services\Settings;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AlertController
{
    public function index(Request $request, Settings $settings): Response
    {
        $show = $request->query('voir') === 'passees' ? 'past' : 'active';

        return Inertia::render('Alerts', [
            'alerts' => Alert::query()->visibleTo($request->user())->with(['hospital', 'machine', 'incident'])
                ->when($show === 'active', fn ($q) => $q->whereNull('resolved_at'), fn ($q) => $q->whereNotNull('resolved_at'))
                ->orderByRaw("case level when 'max' then 0 when 'high' then 1 else 2 end")->latest('created_at')->limit(100)->get()->map(NationalSnapshot::alert(...)),
            'show' => $show, 'settings' => $settings->all(),
        ]);
    }
}
