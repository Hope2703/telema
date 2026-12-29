# Décisions

| # | Décision | Raison |
|---|---|---|
| 1 | Nom : **Telema** | « Debout / lève-toi » en lingala, court, prononçable partout. La disponibilité du nom (marque, domaine) reste à vérifier. |
| 2 | Deux applications React : `field` (terrain, hors ligne) et `app` (Inertia) | Poids et fonctionnement sans réseau. |
| 3 | Le temps réel envoie seulement « quelque chose a changé » ; l'écran relit ensuite les données | Un seul chemin pour le direct et le repli à 15 s, et aucune donnée sensible dans les messages. |
| 4 | Index unique partiel en base : une seule panne ouverte par machine | La règle tient même si deux requêtes arrivent en même temps. |
| 5 | Une panne « marche mal » laisse la machine « debout, à surveiller » | Elle rend encore service. L'alerte maximale ne part que pour un arrêt. |
| 6 | Types vitaux : couveuse, concentrateur d'oxygène, moniteur, groupe électrogène | Leur arrêt menace un patient en quelques minutes. Réglable dans `config/telema.php`. |
| 7 | Un signalement hors ligne plus ancien que la remise en service rejoint l'ancienne panne | Sinon une machine réparée retomberait à tort. |
| 8 | L'heure du téléphone est corrigée avec l'écart mesuré à l'envoi | Beaucoup de téléphones ont une heure fausse. |
| 9 | L'agence lit tout mais ne change pas l'état d'une panne | La responsabilité reste à l'hôpital. |
| 10 | Contours des provinces : geoBoundaries (OpenStreetMap), licence ODbL, simplifiés | 26 provinces, licence ouverte, attribution affichée sur la carte. |
| 11 | Un conflit hors ligne ne bloque pas : les deux versions restent dans le journal, le responsable tranche | Rien n'est perdu. |
| 12 | Pourcentages masqués sous 30 jours-machine observés ; délai médian masqué sous 5 remises en service | Un chiffre sur trois pannes trompe. |
| 13 | Pas de Docker, e-mails de test dans MailHog, déploiement reporté | Demande du porteur du projet. |
| 14 | Quatre rôles : administrateur, agence, responsable, technicien | L'administrateur configure (hôpitaux, réglages, API, tous les comptes). L'agence surveille et gère les comptes, sauf ceux des administrateurs : sinon elle pourrait se donner leurs droits. |
| 15 | Comptes de test avec un mot de passe public, écrit dans le README | Pratique pour essayer. Ces comptes sont refusés, même avec une session ouverte, dès que `DEMO_MODE=false`. |
| 16 | `db:seed` complète sans rien effacer ; `telema:demo-reset` repart de zéro | Relancer l'installation ne doit pas détruire un travail en cours. |
| 17 | Export FHIR : `Device.status` reste `active` pendant une panne | En FHIR R4, ce champ dit si l'appareil existe encore, pas s'il marche. L'état passe par une extension documentée. |
| 18 | On demande un compte, on ne s'inscrit pas | Un compte ouvre les données d'un hôpital. L'agence vérifie la personne. Les rôles nationaux ne se demandent pas. |
| 19 | La vue nationale commence par Kinshasa, avec « Tout le pays » à côté | Le projet démarre dans une ville avant de s'étendre. Une alerte vitale hors de la vue reste annoncée en haut de page. |
| 20 | Contours des 24 communes : OpenStreetMap, licence ODbL, simplifiés à environ 25 m | geoBoundaries ne descend pas aux communes de Kinshasa. |
| 21 | Site, connexion et application refaits en structure classique : barre de navigation, deux colonnes, menu latéral, fil d'Ariane | Retour du porteur du projet : on ne savait ni où l'on était, ni comment revenir, ni qui fait quoi. |
| 22 | Un guide par rôle s'ouvre à la première connexion et reste accessible en haut de page | Chacun doit savoir quel est son geste. Sur un compte de test, il revient à chaque connexion : plusieurs visiteurs le partagent. |
| 23 | En ligne, la démonstration ferme l'administrateur de test, les photos et les e-mails (`showcase` dans `config/telema.php`) | N'importe qui peut entrer comme « agence ». Un inconnu ne doit ni écrire à des gens, ni publier une image, ni fermer la porte aux suivants. |
| 24 | Remise à zéro réservée à l'administrateur ; l'histoire guidée n'efface que si la couveuse a bougé, et se joue une à la fois | Avant, chaque visiteur effaçait le travail des autres. |
| 25 | Le suivi public dit « Assignée à un technicien », sans nom | Le nom apparaissait à qui avait le numéro de suivi. |
| 26 | Graphiques en SVG écrits ici, sans bibliothèque | Trois formes suffisent. Moins de poids, et un tableau de chiffres sous chacun. Rouge et bleu vérifiés pour les daltoniens. |
| 27 | Texte en Figtree au lieu d'Atkinson | Les zéros barrés d'Atkinson gênaient la lecture des chiffres. |
| 28 | L'envoi page fermée ne concerne que les signalements | Une action de technicien demande sa session ; on ne la rejoue pas dans son dos. |
| 29 | Les envois en attente du technicien s'annoncent sur la ligne d'état, déjà présente | Un bandeau qui apparaissait puis disparaissait déplaçait les boutons : l'appui tombait à côté. Trouvé par les tests WebKit. |
