<?php

namespace App\Http\Controllers\Staff;

use App\Services\MonthlyReport;
use App\Services\Pdf;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController
{
    public function __construct(private readonly MonthlyReport $report) {}

    public function index(Request $request): Response
    {
        $month = $this->month($request);

        return Inertia::render('Reports', [
            'month' => $month->format('Y-m'),
            'months' => collect(range(0, 11))->map(fn (int $i) => now()->startOfMonth()->subMonths($i))->map(fn (Carbon $m) => ['value' => $m->format('Y-m'), 'label' => mb_ucfirst($m->translatedFormat('F Y'))]),
            'report' => $this->report->build($month, $request->user()),
            'history' => $this->report->history($month, $request->user()),
        ]);
    }

    public function pdf(Request $request, Pdf $pdf): HttpResponse
    {
        $month = $this->month($request);

        return $pdf->download('report', ['report' => $this->report->build($month, $request->user()), 'month' => $month], 'telema-rapport-'.$month->format('Y-m').'.pdf');
    }

    public function csv(Request $request): StreamedResponse
    {
        $month = $this->month($request);

        return response()->streamDownload(fn () => print $this->report->csv($month, $request->user()), 'telema-pannes-'.$month->format('Y-m').'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    private function month(Request $request): Carbon
    {
        $data = $request->validate(['mois' => ['nullable', 'date_format:Y-m']]);

        return Carbon::createFromFormat('!Y-m', $data['mois'] ?? now()->format('Y-m'));
    }
}
