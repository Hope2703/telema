<?php

namespace App\Http\Controllers;

use App\Models\Photo;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PhotoController
{
    public function __invoke(Photo $photo): StreamedResponse
    {
        Gate::authorize('view', $photo->incident);

        return Storage::disk('local')->response($photo->getAttribute('path'), 'photo.jpg', ['Content-Type' => 'image/jpeg', 'Cache-Control' => 'private, max-age=3600']);
    }
}
