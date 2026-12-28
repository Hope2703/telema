<?php

namespace App\Http\Controllers\Field;

use Illuminate\Http\Response;

/** Sert le service worker avec la liste exacte des fichiers de la version en ligne. */
class ServiceWorkerController
{
    public function __invoke(): Response
    {
        $file = public_path('build/manifest.json');
        $manifest = is_file($file) ? json_decode((string) file_get_contents($file), true) : [];
        $assets = [];
        $visit = function (string $key) use (&$visit, &$assets, $manifest) {
            $entry = $manifest[$key] ?? null;
            if (! $entry || isset($assets[$entry['file']])) {
                return;
            }
            $assets[$entry['file']] = true;
            foreach ([...$entry['css'] ?? [], ...$entry['assets'] ?? []] as $asset) {
                $assets[$asset] = true;
            }
            foreach ([...$entry['imports'] ?? [], ...$entry['dynamicImports'] ?? []] as $next) {
                $visit($next);
            }
        };
        $visit('resources/js/field/main.tsx');
        $urls = array_map(fn (string $f) => '/build/'.$f, array_keys($assets));
        $source = (string) file_get_contents(resource_path('js/field/sw.js'));
        $version = substr(sha1(implode($urls).$source), 0, 12);

        return response(strtr($source, ['__VERSION__' => $version, '__ASSETS__' => json_encode($urls, JSON_UNESCAPED_SLASHES)]))
            ->header('Content-Type', 'text/javascript; charset=utf-8')
            ->header('Cache-Control', 'no-cache');
    }
}
