# Architecture

```
Téléphone (QR)          Navigateur (hôpital, agence, admin)
  petite app React         app React + Inertia
  boîte d'envoi locale     carte, tableaux, formulaires
        │                          │        ▲
        ▼                          ▼        │ « quelque chose a changé »
  ┌────────────────── Laravel ───────────┐  │
  │ contrôleurs → services → PostgreSQL  │──┴─ Reverb (temps réel)
  │ file d'attente → e-mails, SMS        │
  │ horloge → escalades, rappels         │
  └──────────────────────────────────────┘
```

## Où trouver quoi

| Dossier | Rôle |
|---|---|
| `app/Services` | Toutes les règles du métier |
| `app/Services/IncidentService.php` | Seul endroit où une panne naît et change d'état |
| `app/Services/AlertRules.php` | Dernière machine debout, escalade, répétition, pièce jumelle |
| `app/Services/FieldActions.php` | Actions du technicien reçues après une coupure, conflits |
| `app/Services/DemoWorld.php` | Données fictives et comptes de test, toujours identiques |
| `app/Services/Trends.php` | Chiffres des graphiques, tirés de l'histoire des états et des pannes |
| `app/Models/VisibleToUser.php` | Filtre unique qui sépare les hôpitaux |
| `resources/js/field` | Téléphone : signaler, suivre, espace technicien, hors ligne |
| `resources/js/app` | Écrans hôpital, agence, administrateur, démonstration |
| `resources/js/app/ui/Chart.tsx` | Les graphiques, en SVG, chacun avec son tableau |
| `resources/js/shared` | Dessin des machines, couleurs, temps réel |
| `scripts` | Installation, lancement local, serveur des tests, captures |

## Cycle d'une panne

`signalée → confirmée → assignée → en cours → réparée → vérifiée`, avec `en attente de pièce` et `rejetée`.
Les passages permis sont écrits à un seul endroit, dans `app/Enums/IncidentStatus.php`. Le serveur refuse les autres.
Une machine ne redevient « en service » qu'après la vérification du responsable.

## Protections dans la base elle-même

- Un index unique partiel interdit deux pannes ouvertes pour une machine.
- Chaque envoi du téléphone porte un identifiant unique, refusé la deuxième fois.
- Un déclencheur PostgreSQL interdit de modifier ou d'effacer une ligne du journal.

## Dépendances

| Paquet | Pourquoi |
|---|---|
| laravel/framework | Routes, base, files d'attente, e-mails, sécurité : tout le serveur |
| laravel/reverb | Temps réel sur notre propre serveur, sans service payant |
| laravel/sanctum | Jetons d'API avec des droits et une date de fin |
| inertiajs/inertia-laravel, @inertiajs/react | Pages React sans écrire une API pour chaque écran |
| bacon/bacon-qr-code | QR codes des étiquettes |
| dompdf/dompdf | PDF des étiquettes et des rapports, sans navigateur sur le serveur |
| react, react-dom | Interface |
| maplibre-gl | Carte libre, qui marche avec nos contours et sans clé |
| pusher-js | Client du protocole parlé par Reverb |
| jsqr | Lecture du QR quand le navigateur ne sait pas le faire |
| @fontsource/* | Polices servies par nous : rien à charger sur Internet |

Outils de développement : Vite et Tailwind (compilation), TypeScript et Larastan (types), Pint (style), Pest, Vitest et
Playwright (tests), axe (accessibilité), fake-indexeddb (tests du hors ligne).
