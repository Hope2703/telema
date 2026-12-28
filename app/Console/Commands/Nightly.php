<?php

namespace App\Console\Commands;

use App\Models\Import;
use App\Models\Photo;
use App\Models\Report;
use App\Services\AlertRules;
use App\Services\Settings;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/** Ménage de nuit : surveillance recalculée, textes libres et photos anciens effacés. */
class Nightly extends Command
{
    protected $signature = 'telema:nightly';

    protected $description = 'Recalcule la surveillance et applique la durée de conservation';

    public function handle(AlertRules $rules): int
    {
        $rules->refreshWatch();
        $limit = now()->subMonths((int) Settings::get('retention_months'));

        $photos = 0;
        Photo::query()->where('created_at', '<', $limit)->whereHas('incident', fn ($q) => $q->whereNotNull('closed_at'))->each(function (Photo $photo) use (&$photos) {
            Storage::disk('local')->delete($photo->getAttribute('path'));
            $photo->delete();
            $photos++;
        });
        $texts = Report::query()->where('received_at', '<', $limit)->where(fn ($q) => $q->whereNotNull('comment')->orWhereNotNull('device_id'))
            ->update(['comment' => null, 'device_id' => null]);
        Import::query()->where('created_at', '<', now()->subDays(30))->delete();
        DB::table('notifications')->where('created_at', '<', $limit)->delete();

        $this->info("{$photos} photo(s) et {$texts} commentaire(s) effacés.");

        return self::SUCCESS;
    }
}
