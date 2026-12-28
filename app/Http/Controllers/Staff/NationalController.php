<?php

namespace App\Http\Controllers\Staff;

use App\Services\NationalSnapshot;
use App\Services\Statistics;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class NationalController
{
    public function __construct(private readonly NationalSnapshot $snapshot) {}

    public function index(Request $request): Response
    {
        $filters = $this->filters($request);

        return Inertia::render('National', [
            'initial' => $this->snapshot->build($filters), 'filters' => $filters, 'definitions' => Statistics::DEFINITIONS,
            'provinces' => NationalSnapshot::provinces(), 'types' => NationalSnapshot::types(),
        ]);
    }

    public function data(Request $request): JsonResponse
    {
        return response()->json($this->snapshot->build($this->filters($request)));
    }

    /** @return array{province: ?string, type: ?string, state: ?string} */
    private function filters(Request $request): array
    {
        $f = $request->validate(['province' => ['nullable', 'string', 'max:5'], 'type' => ['nullable', 'string', 'max:30'], 'state' => ['nullable', 'in:ok,down,vital,stale']]);

        return ['province' => $f['province'] ?? null, 'type' => $f['type'] ?? null, 'state' => $f['state'] ?? null];
    }

    public function provinces(): BinaryFileResponse
    {
        return response()->file(resource_path('geo/provinces.geojson'), ['Content-Type' => 'application/geo+json', 'Cache-Control' => 'public, max-age=604800']);
    }
}
