<?php

namespace App\Services;

use Dompdf\Dompdf;
use Dompdf\Options;
use Illuminate\Http\Response;

class Pdf
{
    /** @param array<string, mixed> $data */
    public function download(string $view, array $data, string $filename): Response
    {
        return response($this->render($view, $data), 200, ['Content-Type' => 'application/pdf', 'Content-Disposition' => 'inline; filename="'.$filename.'"']);
    }

    /** @param array<string, mixed> $data */
    public function render(string $view, array $data): string
    {
        // Aucun accès réseau ni PHP dans le document : seules les images intégrées sont acceptées.
        $options = new Options(['isRemoteEnabled' => false, 'isPhpEnabled' => false, 'defaultFont' => 'DejaVu Sans', 'tempDir' => storage_path('framework/cache'), 'fontCache' => storage_path('framework/cache')]);
        $pdf = new Dompdf($options);
        $pdf->loadHtml(view('pdf.'.$view, $data)->render(), 'UTF-8');
        $pdf->setPaper('A4');
        $pdf->render();

        return (string) $pdf->output();
    }
}
