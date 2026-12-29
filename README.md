# Telema

**Démonstration non officielle, données fictives.** « Telema » veut dire « lève-toi », « debout » en lingala.

Une machine tombe en panne à l'hôpital. L'infirmière scanne le QR code collé dessus et signale la panne en quelques
secondes, sans compte et même sans réseau. Le technicien est prévenu. L'agence nationale voit sur une carte quelles
machines sont debout.

![Vue nationale](docs/captures/national.png)

**Pour comprendre le projet : [docs/PROJET.md](docs/PROJET.md)** (aussi en [PDF](docs/Telema-projet.pdf)) : le problème, à qui cela sert, les technologies.

![Les graphiques de l'agence](docs/captures/graphiques.png)

## Lancer sur son ordinateur

Il faut PHP 8.4, Composer, Node 22 ou plus et PostgreSQL 15 ou plus. Pas de Docker.

```
composer install
npm install
npm run setup
npm run local
```

Le site est sur <http://localhost:8000>, l'histoire guidée sur <http://localhost:8000/demo>.

`npm run setup` demande le mot de passe de votre PostgreSQL, crée la base, les tables, les données fictives et les
comptes de test, puis compile le site. Mot de passe oublié ? `npm run setup -- --base-privee` crée une base à part dans
`storage/postgres`, sans rien demander. Relancer cette commande n'efface rien.

**E-mails.** Lancez MailHog : tous les messages arrivent sur <http://localhost:8025>. Aucun ne part vraiment.
Les SMS sont écrits dans `storage/logs`, jamais envoyés.

**Essayer avec un vrai téléphone.** `npm run local -- --reseau` ouvre le site aux téléphones du même Wi-Fi.
Le fonctionnement sans réseau et la caméra demandent alors HTTPS (voir [LIMITES.md](LIMITES.md)).

## Comptes de test

Mot de passe commun : **`Telema-Demo-2026`**. La page de connexion propose aussi tous ces comptes en un clic.

| Rôle | E-mail | Peut faire |
|---|---|---|
| Administrateur | `admin@demo.telema.test` | Tout voir. Configurer hôpitaux, comptes, réglages et accès API |
| Agence nationale | `agence@demo.telema.test` | Carte, alertes, rapports de tous les hôpitaux. Gérer les comptes, sauf les administrateurs |
| Responsable d'hôpital | `responsable1@…` à `responsable12@demo.telema.test` | Pannes, machines, étiquettes et rapports de son hôpital seulement |
| Technicien | `technicien1@…` à `technicien14@demo.telema.test` | Ses interventions, même sans réseau |
| Infirmière | aucun compte | Signaler et suivre une panne |

`responsable1`, `technicien1` et `technicien2` sont dans le même hôpital, celui de l'histoire guidée.

```
php artisan db:seed             remet les comptes de test, sans rien effacer
php artisan telema:demo-reset   efface tout et recrée les données fictives
```

Ces commandes ne font rien de dangereux ailleurs : avec `DEMO_MODE=false`, la remise à zéro est impossible et les comptes
de test ne peuvent plus se connecter. On crée alors le premier administrateur avec `php artisan telema:admin`, qui demande
le mot de passe et n'en propose aucun.

Si PHP répond « could not find driver », l'extension PostgreSQL n'est pas active dans votre `php.ini`. `npm run setup` et
`npm run local` s'en passent ; pour les commandes `php artisan`, activez `pdo_pgsql`.

## Obtenir un compte

On ne s'inscrit pas seul : un compte ouvre les données d'un hôpital. La personne remplit « Demander un compte » sur le site.
L'agence est prévenue par e-mail et répond dans « Comptes ». Si elle accepte, un e-mail part avec un lien pour choisir son
mot de passe. Si elle refuse, la personne le sait aussi, avec la raison.
À la première connexion, un guide explique le rôle de chacun.

## Kinshasa, puis le pays

La vue nationale s'ouvre sur Kinshasa, commune par commune : six hôpitaux fictifs dans six communes. « Tout le pays » montre
les 26 provinces. Pour étendre, l'administrateur ajoute un hôpital dans « Hôpitaux », puis on ouvre le compte de son
responsable et on imprime les étiquettes. Rien à changer dans le code.

## Mettre en ligne

Lisez d'abord [SECURITE.md](SECURITE.md), puis lancez `php artisan telema:verifier` : chaque réglage dangereux est nommé.

## Vérifier

```
php artisan test                 règles, droits, alertes, imports, API
npm test                         envoi hors ligne
npm run types                    types TypeScript
composer analyse                 types PHP
npx playwright install chromium  une seule fois
npm run e2e                      parcours complets, accessibilité, quatre tailles d'écran
```

GitHub relance tout à chaque envoi (`.github/workflows/tests.yml`), avec Chromium, Firefox et le moteur de Safari, et passe
les exports au validateur FHIR officiel de HL7.

## Lire ensuite

- [docs/PROJET.md](docs/PROJET.md) : le projet, son utilité, ses technologies
- [SECURITE.md](SECURITE.md) : ce qui est public, ce qui est protégé, comment mettre en ligne
- [DEMO.md](DEMO.md) : présenter le projet en 90 secondes
- [COMPRENDRE.md](COMPRENDRE.md) : comment ça marche, expliqué simplement
- [ARCHITECTURE.md](ARCHITECTURE.md) : organisation du code et rôle de chaque dépendance
- [DECISIONS.md](DECISIONS.md) : choix faits et raisons
- [LIMITES.md](LIMITES.md) : ce qui manque ou n'a pas été vérifié

Contours des provinces : geoBoundaries. Contours des communes de Kinshasa : © contributeurs OpenStreetMap. Licence ODbL.
