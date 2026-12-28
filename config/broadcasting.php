<?php

return [
    'default' => env('BROADCAST_CONNECTION', 'null'),

    'connections' => [
        'reverb' => [
            'driver' => 'reverb',
            'key' => env('REVERB_APP_KEY'),
            'secret' => env('REVERB_APP_SECRET'),
            'app_id' => env('REVERB_APP_ID'),
            'options' => [
                'host' => env('REVERB_HOST', '127.0.0.1'),
                'port' => env('REVERB_PORT', 8080),
                'scheme' => env('REVERB_SCHEME', 'http'),
                'useTLS' => env('REVERB_SCHEME', 'http') === 'https',
            ],
            // Un serveur temps réel arrêté ne doit pas ralentir un signalement.
            'client_options' => ['timeout' => 1.5, 'connect_timeout' => 0.5],
            // Adresse vue par le navigateur. Vide : l'interface se contente d'actualiser toutes les 15 secondes.
            'public' => env('REVERB_PUBLIC_HOST') ? [
                'key' => env('REVERB_APP_KEY'),
                'host' => env('REVERB_PUBLIC_HOST'),
                'port' => (int) env('REVERB_PUBLIC_PORT', 8080),
                'scheme' => env('REVERB_PUBLIC_SCHEME', 'http'),
            ] : null,
        ],
        'log' => ['driver' => 'log'],
        'null' => ['driver' => 'null'],
    ],
];
