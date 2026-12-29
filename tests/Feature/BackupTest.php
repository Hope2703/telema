<?php

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Process;

test('la sauvegarde est relue, et les plus anciennes sont effacées', function () {
    $dir = storage_path('framework/testing/sauvegardes');
    File::deleteDirectory($dir);
    File::ensureDirectoryExists($dir);
    foreach (['2026-01-01', '2026-01-02', '2026-01-03'] as $day) {
        File::put("{$dir}/telema-{$day}-023000.dump", 'x');
    }
    config(['telema.backup' => ['dir' => $dir, 'keep' => 2, 'pg_dump' => 'pg_dump']]);
    Process::fake(function ($p) {
        if ($p->command[0] === 'pg_dump') {
            expect(implode(' ', $p->command))->not->toContain((string) config('database.connections.pgsql.password'));
            File::put($p->command[array_search('-f', $p->command, true) + 1], 'copie');

            return Process::result();
        }

        return Process::result('TABLE DATA public journal');
    });
    $this->artisan('telema:sauvegarde')->assertSuccessful();
    expect(File::files($dir))->toHaveCount(2)->and(is_file("{$dir}/telema-2026-01-03-023000.dump"))->toBeTrue();

    // Copie illisible : elle est jetée, et la commande le dit.
    Process::fake(fn ($p) => $p->command[0] === 'pg_dump' ? Process::result() : Process::result('', 'fichier abîmé', 1));
    $this->travel(1)->minutes();
    $this->artisan('telema:sauvegarde')->assertFailed();
    expect(File::files($dir))->toHaveCount(2);
    File::deleteDirectory($dir);
});
