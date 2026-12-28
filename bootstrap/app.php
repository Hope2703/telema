<?php

use App\Http\Middleware\DemoOnly;
use App\Http\Middleware\EnsureActive;
use App\Http\Middleware\EnsureRole;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\SecurityHeaders;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Laravel\Sanctum\Http\Middleware\CheckAbilities;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->append(SecurityHeaders::class);
        $middleware->web(append: [EnsureActive::class, HandleInertiaRequests::class]);
        $middleware->api(append: [EnsureActive::class]);
        $middleware->alias(['role' => EnsureRole::class, 'demo' => DemoOnly::class, 'abilities' => CheckAbilities::class]);
        $middleware->redirectGuestsTo('/connexion');
        $middleware->redirectUsersTo(fn (Request $request) => $request->user()->homePath());
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*', 'public/*') || $request->expectsJson(),
        );
        // Pages d'erreur dans le style de l'application, avec une issue.
        $exceptions->respond(function (Response $response, Throwable $e, Request $request) {
            $status = $response->getStatusCode();
            if ($status === 419) {
                return back()->withErrors(['rule' => 'La page était ouverte depuis trop longtemps. Recommencez.']);
            }
            $page = in_array($status, [403, 404, 429, 503], true) || ($status === 500 && ! config('app.debug'));
            if ($page && ! $request->is('api/*', 'public/*') && ! ($request->expectsJson() && ! $request->hasHeader('X-Inertia'))) {
                return Inertia::render('Error', ['status' => $status, 'message' => $status === 403 ? $e->getMessage() : null])
                    ->toResponse($request)->setStatusCode($status);
            }

            return $response;
        });
    })->create();
