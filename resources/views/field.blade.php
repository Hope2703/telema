<!doctype html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="theme-color" content="#F4F7F5">
    <meta name="robots" content="noindex">
    <title>Telema</title>
    <link rel="icon" href="/icon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/icon-192.png">
    <link rel="manifest" href="/manifest.webmanifest">
    @if (! app()->runningUnitTests())
        @viteReactRefresh
        @vite('resources/js/field/main.tsx')
    @endif
    @if ($boot)
        <script type="application/json" id="boot">@json($boot)</script>
    @endif
</head>
<body>
    <div id="root"></div>
    <noscript>Telema a besoin de JavaScript. Pour signaler la panne, appelez le numéro écrit sur l'étiquette.</noscript>
</body>
</html>
