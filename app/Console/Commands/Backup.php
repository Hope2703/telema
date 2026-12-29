<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Process;

/** Copie de la base, chaque nuit. Une sauvegarde qui ne se relit pas n'est pas gardée. */
class Backup extends Command
{
    protected $signature = 'telema:sauvegarde';

    protected $description = 'Sauvegarde la base et efface les copies les plus anciennes';

    public function handle(): int
    {
        ['dir' => $dir, 'keep' => $keep, 'pg_dump' => $dump] = config('telema.backup');
        $db = config('database.connections.pgsql');
        File::ensureDirectoryExists($dir, 0700);
        $file = $dir.'/telema-'.now()->format('Y-m-d-His').'.dump';
        // Le mot de passe passe par l'environnement : il n'apparaît pas dans la liste des programmes.
        $env = ['PGPASSWORD' => (string) $db['password']];
        $r = Process::env($env)->timeout(600)->run([$dump, '-Fc', '-h', $db['host'], '-p', (string) $db['port'], '-U', $db['username'], '-f', $file, $db['database']]);
        $list = $r->successful() ? Process::run([dirname($dump) === '.' ? 'pg_restore' : dirname($dump).'/pg_restore', '--list', $file]) : $r;
        if (! $list->successful() || ! str_contains($list->output(), 'TABLE DATA public journal')) {
            File::delete($file);
            $this->error('Sauvegarde impossible : '.trim($r->errorOutput().$list->errorOutput()));

            return self::FAILURE;
        }
        $old = collect(File::glob($dir.'/telema-*.dump'))->sortDesc()->slice(max(1, $keep));
        File::delete($old->all());
        $this->info('Sauvegarde relue : '.basename($file).', '.round(File::size($file) / 1024).' Ko.');

        return self::SUCCESS;
    }
}
