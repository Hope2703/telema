<!doctype html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#F4F7F5">
    <meta name="description" content="Démonstration non officielle : signaler la panne d'une machine hospitalière en quelques secondes et voir quelles machines sont debout.">
    <title inertia>Telema</title>
    <link rel="icon" href="/icon.svg" type="image/svg+xml">
    <link rel="manifest" href="/manifest.webmanifest">
    @if (! app()->runningUnitTests())
        @viteReactRefresh
        @vite('resources/js/app/main.tsx')
    @endif
    @inertiaHead
</head>
<body>
    @inertia
</body>
</html>
