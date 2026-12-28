<?php

namespace App\Services;

use App\Enums\Severity;
use App\Enums\Symptom;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;

final readonly class ReportInput
{
    public function __construct(
        public string $clientUuid,
        public Severity $severity,
        public Symptom $symptom,
        public Carbon $reportedAt,
        public ?string $deviceId = null,
        public ?string $comment = null,
        public ?UploadedFile $photo = null,
        public string $locale = 'fr',
    ) {}
}
