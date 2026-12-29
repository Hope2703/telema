<?php

return [
    // Mode présentation. À false : /demo, comptes en un clic et réinitialisation n'existent plus.
    'demo_mode' => (bool) env('DEMO_MODE', false),

    // Démonstration ouverte sur Internet : pas d'administrateur de test, pas de photo, aucun e-mail envoyé.
    'showcase' => env('DEMO_MODE', false) && env('APP_ENV') === 'production',

    // Serveur frontal autorisé à dire la vraie adresse du visiteur.
    'trusted_proxies' => env('TRUSTED_PROXIES'),

    // Sauvegardes de la base : dossier, nombre gardé, programme.
    'backup' => ['dir' => env('BACKUP_DIR') ?: storage_path('app/private/sauvegardes'), 'keep' => (int) env('BACKUP_KEEP', 14), 'pg_dump' => env('PG_DUMP') ?: 'pg_dump'],

    // Mot de passe commun des comptes de test. Il ne protège rien : ces comptes sont fermés dès que DEMO_MODE=false.
    'demo_password' => 'Telema-Demo-2026',

    // Jeton du QR « à scanner » affiché dans /demo.
    'demo_hospital' => 'Hôpital Démo Mosala',

    // Un arrêt de ces types menace un patient en quelques minutes.
    'vital_types' => ['incubator', 'oxygen_concentrator', 'monitor', 'generator'],

    // Valeurs de départ des réglages modifiables dans l'interface (table settings).
    'defaults' => [
        'escalation_manager_minutes' => 15,
        'escalation_agency_minutes' => 60,
        'stale_after_days' => 7,
        'recurrence_count' => 3,
        'recurrence_days' => 90,
        'sister_count' => 3,
        'emergency_phone' => env('EMERGENCY_PHONE', ''),
        'retention_months' => 24,
    ],

    // En dessous, l'interface écrit « Pas assez de données ».
    'min_machine_days' => 30,
    'min_recoveries' => 5,

    'photo' => ['max_kb' => 6144, 'max_side' => 1600],

    'sms' => [
        // « log » écrit dans le journal, « http » appelle le fournisseur configuré.
        'driver' => env('SMS_DRIVER', 'log'),
        'http' => [
            'url' => env('SMS_HTTP_URL'),
            'token' => env('SMS_HTTP_TOKEN'),
            'to_field' => env('SMS_HTTP_TO_FIELD', 'to'),
            'text_field' => env('SMS_HTTP_TEXT_FIELD', 'message'),
            'from' => env('SMS_HTTP_FROM', 'Telema'),
        ],
    ],
];
