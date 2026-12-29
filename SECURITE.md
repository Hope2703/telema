# Sécurité

## Ce qui s'ouvre sans compte

| Page | Ce qu'elle montre |
|---|---|
| Accueil, connexion, demande de compte | Présentation. La liste des hôpitaux n'apparaît que dans la démonstration |
| Signaler (`/m/…`, `/c/…`) | Une machine : nom, service, hôpital, état. Il faut son QR code ou son code court |
| Suivre (`/suivi/…`) | Les étapes d'une réparation. Il faut le numéro. Ni nom de personne, ni commentaire, ni photo |
| Démonstration (`/demo`) | Des données fictives, seulement si `DEMO_MODE=true` |
| Contours des cartes, définitions FHIR | Aucune donnée d'hôpital |

Tout le reste demande un compte : carte, pannes, machines, rapports, étiquettes, photos, description de l'API.
`tests/Feature/OnlineTest.php` contient la liste complète. **Une nouvelle route ouverte par erreur fait échouer ce test.**

## Protections

- **Droits** vérifiés trois fois par le serveur : la route, la liste, l'objet. Un responsable ne voit pas les autres hôpitaux.
- **Mots de passe** de 12 caractères au moins, hachés. Cinq essais par minute. Les réponses ne disent pas si une adresse existe.
- **Sessions** chiffrées, cookies en HTTPS seulement dès que l'adresse du site est en `https`.
- **Après la déconnexion**, « précédent » ne remontre rien : l'historique est chiffré et sa clé est jetée.
- **Envois publics** limités par adresse et par machine. Codes courts limités à 15 essais par minute.
- **Photos** redessinées par le serveur (position GPS effacée), rangées hors du dossier public.
- **En-têtes** : politique de contenu stricte, pas d'affichage dans un autre site, pages internes absentes des moteurs de recherche.
- **Journal** protégé par la base. **Exports CSV** sans formule exécutable.
- **Dépendances** vérifiées à chaque envoi sur GitHub.

## Démonstration ouverte sur Internet

Avec `DEMO_MODE=true` et `APP_ENV=production`, n'importe qui peut entrer dans un compte de test. Telema se ferme donc davantage :

- le compte administrateur de test n'existe plus pour personne ;
- aucun e-mail ni SMS ne part ;
- aucune photo n'est acceptée ;
- les comptes partagés ne se modifient pas ;
- une seule histoire guidée se joue à la fois, et tout revient au départ à 3 h.

Un visiteur peut encore écrire un commentaire, que les autres comptes de test verront jusqu'à la nuit.

**Ne mettez jamais de vraies données dans une base de démonstration.**

## Avant d'ouvrir le site

```
php artisan telema:verifier      nomme chaque réglage dangereux
php artisan telema:sauvegarde    copie la base, relit la copie, garde les 14 dernières
```

La sauvegarde part seule à 2 h 30 en production. Elle reste sur le même serveur : copiez `BACKUP_DIR` ailleurs, avec `storage/app/private/photos`.

Derrière un serveur frontal (nginx, Cloudflare), remplissez `TRUSTED_PROXIES` avec son adresse. Sinon, tous les visiteurs
semblent venir du même endroit et partagent la même limite d'envois.

## Signaler une faille

Ouvrez un « Security advisory » privé sur GitHub, plutôt qu'un ticket public.
