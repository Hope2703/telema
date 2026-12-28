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
