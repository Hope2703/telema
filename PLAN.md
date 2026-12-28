# Plan — Telema

**Telema** veut dire « lève-toi », « debout » en lingala. C'est le nom retenu pour le projet « Machine Debout ».

## Ordre de construction

| Étape | Contenu | Preuve attendue |
|---|---|---|
| 1 | Base, rôles, données de démonstration, système visuel | Tests des droits, jeu de données toujours identique |
| 2 | Scan, signalement, cycle de vie complet | Scénarios 1, 4, 6, 7 |
| 3 | Hors ligne, zéro doublon | Scénarios 2, 3 |
| 4 | Carte, temps réel, alertes | Scénarios 5, 8, 11 |
| 5 | `/demo` et page d'accueil | Histoire jouée dans un navigateur, scénario 10 |
| 6 | Inventaire, CSV, étiquettes, maintenance, rapports | Scénario 9 |
| 7 | API et FHIR | OpenAPI, contrôle de structure FHIR R4 |
| 8 | Sécurité, accessibilité | axe, scénario 12 |
| 9 | Administrateur, comptes de test (demande ajoutée) | Tests des droits, connexion de chaque rôle |
| 10 | Documents et captures | Relecture |

## Contradictions relevées dans la demande, et solution retenue

1. **« React avec Inertia » contre « moins de 150 Ko » et « marche sans réseau ».** Inertia demande chaque page au serveur.
   Le parcours de terrain (signaler, suivre, espace technicien) est donc une petite application React séparée, sans Inertia.
   Les espaces hôpital, agence et démonstration utilisent Inertia.
2. **« La carte réagit aussitôt » contre « signalée → confirmée ».** La machine se couche dès le signalement, avec la mention
   « non confirmée ». Un rejet la relève.
3. **« Elle marche mal » : debout ou en panne ?** Elle penche. Elle compte encore comme debout, mais jamais comme machine sœur.
4. **« Journal non modifiable » contre « la réinitialisation efface tout ».** La base refuse de modifier ou supprimer une ligne du
   journal. Seule la réinitialisation, impossible si `DEMO_MODE=false`, vide la table entière.
5. **« Une donnée ancienne est grise » contre « un hôpital sans panne est silencieux ».** Le responsable a un bouton
   « Tout est à jour » qui date l'inventaire sans rien changer d'autre.
6. **« Accepter » n'est pas un état du cycle.** C'est une ligne du journal ; l'état reste « assignée ».

## Changement demandé en cours de route

Tout tourne **en local**, sans Docker : PHP, PostgreSQL et Reverb installés sur la machine, e-mails reçus dans MailHog.
Le déploiement (section 10 : images, proxy, sauvegardes, intégration continue) est reporté jusqu'à la validation de l'application.
