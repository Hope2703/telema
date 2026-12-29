<?php

namespace App\Http\Controllers\Staff;

use App\Models\Hospital;
use App\Services\NationalSnapshot;
use App\Services\Statistics;
use App\Services\Trends;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class NationalController
{
    public function __construct(private readonly NationalSnapshot $snapshot) {}

    public function index(Request $request, Trends $trends): Response
    {
        $filters = $this->filters($request);
        // On commence par Kinshasa. « Tout le pays » est à un appui, et reste le choix si Kinshasa est vide.
        if (! $request->has('province') && Hospital::query()->where('province_code', NationalSnapshot::KINSHASA)->exists()) {
            $filters['province'] = NationalSnapshot::KINSHASA;
        }

        return Inertia::render('National', [
            'initial' => $this->snapshot->build($filters), 'filters' => $filters, 'definitions' => Statistics::DEFINITIONS,
            // Relu seulement quand un événement arrive : la carte, elle, reste légère.
            'trends' => fn () => $trends->build($filters['province'] ? array_values(Hospital::query()->where('province_code', $filters['province'])->pluck('id')->all()) : null, $filters['type']),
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

        $province = $f['province'] ?? null;

        return ['province' => $province === 'tout' ? null : $province, 'type' => $f['type'] ?? null, 'state' => $f['state'] ?? null];
    }

    public function communes(): BinaryFileResponse
    {
        return response()->file(resource_path('geo/communes.geojson'), ['Content-Type' => 'application/geo+json', 'Cache-Control' => 'public, max-age=604800']);
    }

    public function provinces(): BinaryFileResponse
    {
        return response()->file(resource_path('geo/provinces.geojson'), ['Content-Type' => 'application/geo+json', 'Cache-Control' => 'public, max-age=604800']);
    }
}
