<?php

namespace App\Services;

use BaconQrCode\Common\ErrorCorrectionLevel;
use BaconQrCode\Renderer\GDLibRenderer;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;

class Qr
{
    /** Image intégrée pour le PDF. Correction « Q » : lisible même si un quart de l'étiquette est abîmé. */
    public function png(string $text): string
    {
        return 'data:image/png;base64,'.base64_encode((new Writer(new GDLibRenderer(420, 2)))->writeString($text, ecLevel: ErrorCorrectionLevel::Q()));
    }

    public function svg(string $text): string
    {
        $svg = (new Writer(new ImageRenderer(new RendererStyle(240, 1), new SvgImageBackEnd)))->writeString($text, ecLevel: ErrorCorrectionLevel::M());

        return 'data:image/svg+xml;base64,'.base64_encode($svg);
    }
}
