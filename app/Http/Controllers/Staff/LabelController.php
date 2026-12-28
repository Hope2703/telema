<?php

namespace App\Http\Controllers\Staff;

use App\Enums\MachineStatus;
use App\Models\Machine;
use App\Services\Pdf;
use App\Services\Qr;
use App\Services\Settings;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class LabelController
{
    public function index(Request $request): Response
    {
        Gate::authorize('create', Machine::class);

        return Inertia::render('Labels', [
            'machines' => Machine::query()->visibleTo($request->user())->where('status', '!=', MachineStatus::Retired)->orderBy('service')->orderBy('name')->get()
                ->map(fn (Machine $m) => ['id' => $m->id, 'name' => $m->name, 'type' => $m->type->value, 'service' => $m->service, 'code' => $m->short_code, 'status' => $m->status->value]),
            'localUrl' => self::isLocal() ? config('app.url') : null,
        ]);
    }

    public static function isLocal(): bool
    {
        $host = (string) parse_url((string) config('app.url'), PHP_URL_HOST);

        return in_array($host, ['localhost', '127.0.0.1', '::1', ''], true) || str_ends_with($host, '.local') || str_ends_with($host, '.test')
            || (filter_var($host, FILTER_VALIDATE_IP) && ! filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE));
    }

    public function pdf(Request $request, Pdf $pdf, Qr $qr): HttpResponse
    {
        Gate::authorize('create', Machine::class);
        $data = $request->validate(['ids' => ['required', 'array', 'max:200'], 'ids.*' => ['integer']]);
        $machines = Machine::query()->visibleTo($request->user())->with('hospital')->whereIn('id', $data['ids'])->where('status', '!=', MachineStatus::Retired)->orderBy('service')->orderBy('name')->get();
        abort_if($machines->isEmpty(), 404);

        return $pdf->download('labels', [
            'labels' => $machines->map(fn (Machine $m) => ['machine' => $m, 'qr' => $qr->png($m->reportUrl())]),
            'phone' => Settings::get('emergency_phone'), 'host' => preg_replace('#^https?://#', '', (string) config('app.url')),
        ], 'etiquettes.pdf');
    }
}
