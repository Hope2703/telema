<?php

namespace App\Services;

use App\Models\Incident;
use App\Models\Photo;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PhotoStore
{
    /** Redessine l'image : seul le dessin reste, les métadonnées (position, appareil, date) disparaissent. */
    public function sanitize(UploadedFile $file): string
    {
        $path = $file->getRealPath();
        $info = @getimagesize($path);
        if (! $info || ! in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true)) {
            throw new BusinessRuleException('Ce fichier n\'est pas une photo JPEG, PNG ou WebP.', 'photo');
        }
        if ($info[0] * $info[1] > 40_000_000) {
            throw new BusinessRuleException('Cette photo est trop grande.', 'photo');
        }
        $image = @imagecreatefromstring((string) file_get_contents($path));
        if (! $image) {
            throw new BusinessRuleException('Cette photo est illisible.', 'photo');
        }
        $orientation = $info[2] === IMAGETYPE_JPEG && function_exists('exif_read_data') ? (@exif_read_data($path)['Orientation'] ?? 1) : 1;
        $angle = [3 => 180, 6 => -90, 8 => 90][$orientation] ?? 0;
        if ($angle) {
            $image = imagerotate($image, $angle, 0) ?: $image;
        }

        $max = (int) config('telema.photo.max_side');
        [$w, $h] = [imagesx($image), imagesy($image)];
        $scale = min(1, $max / max($w, $h));
        $canvas = imagecreatetruecolor(max(1, (int) round($w * $scale)), max(1, (int) round($h * $scale)));
        imagefill($canvas, 0, 0, (int) imagecolorallocate($canvas, 255, 255, 255));
        imagecopyresampled($canvas, $image, 0, 0, 0, 0, imagesx($canvas), imagesy($canvas), $w, $h);
        ob_start();
        imagejpeg($canvas, null, 80);

        return (string) ob_get_clean();
    }

    public function save(string $jpeg, Incident $incident, ?User $user = null): Photo
    {
        $id = (string) Str::uuid();
        $path = "photos/{$id}.jpg";
        Storage::disk('local')->put($path, $jpeg);

        return Photo::query()->create([
            'id' => $id, 'incident_id' => $incident->id, 'user_id' => $user?->id, 'path' => $path, 'size' => strlen($jpeg), 'created_at' => now(),
        ]);
    }
}
