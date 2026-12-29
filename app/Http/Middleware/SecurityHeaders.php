<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Vite;
use Symfony\Component\HttpFoundation\Response;

class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $nonce = Vite::useCspNonce();
        $response = $next($request);

        $reverb = config('broadcasting.connections.reverb.public');
        $ws = $reverb ? sprintf('%s://%s:%s', $reverb['scheme'] === 'https' ? 'wss' : 'ws', $reverb['host'], $reverb['port']) : '';
        $csp = [
            "default-src 'self'",
            "script-src 'self' 'nonce-{$nonce}'",
            // React et MapLibre posent des styles sur les éléments.
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob:",
            "font-src 'self'",
            "connect-src 'self' {$ws}",
            "worker-src 'self' blob:",
            "media-src 'self' blob:",
            "frame-src 'self'",
            "frame-ancestors 'self'",
            "base-uri 'self'",
            "form-action 'self'",
            "object-src 'none'",
        ];
        // En développement, Vite sert ses fichiers depuis un autre port.
        if (! is_file(public_path('hot'))) {
            $response->headers->set('Content-Security-Policy', implode('; ', $csp));
        }
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('X-Frame-Options', 'SAMEORIGIN');
        $response->headers->set('Referrer-Policy', 'same-origin');
        $response->headers->set('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
        $response->headers->set('Cross-Origin-Opener-Policy', 'same-origin');
        $response->headers->remove('X-Powered-By');
        if (! headers_sent()) {
            header_remove('X-Powered-By');
        }
        if ($request->isSecure()) {
            $response->headers->set('Strict-Transport-Security', 'max-age=31536000');
        }
        // Seules les pages de présentation ont leur place dans un moteur de recherche.
        if (! $request->is('/', 'demo', 'build/*')) {
            $response->headers->set('X-Robots-Tag', 'noindex');
        }
        // Une page de compte ne reste pas dans la mémoire du navigateur : après la déconnexion, « précédent » redemande au serveur.
        if ($request->hasSession() && $request->user() && ! $request->is('photos/*')) {
            $response->headers->set('Cache-Control', 'no-store, private');
        }

        return $response;
    }
}
