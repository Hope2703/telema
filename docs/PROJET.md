# Telema, le projet expliqué

**Savoir, à chaque instant, quelles machines sont encore debout dans les hôpitaux.**

*Démonstration non officielle. Tous les hôpitaux, personnes, machines et chiffres sont fictifs. « Telema » veut dire « lève-toi » en lingala.*

![La vue nationale](captures/national.png)

## 1. Le problème

Une couveuse s'arrête dans une salle de néonatologie. L'infirmière le voit tout de suite. Mais ensuite ?

- **L'information se perd.** Elle part par un appel, un papier ou une personne qui passe. Personne ne sait si le technicien l'a reçue.
- **Personne ne voit l'ensemble.** Le responsable connaît son hôpital. L'agence de santé, elle, ne sait pas quel hôpital vient de perdre sa dernière machine.
- **La panne n'a pas de mémoire.** On répare, on oublie. Six mois plus tard, on ne sait plus que cette machine est déjà tombée trois fois.
- **Le réseau manque.** Un outil qui a besoin d'Internet à chaque appui n'est pas utilisable partout.

Ce constat est le point de départ du projet. Il reste à le mesurer avec de vrais hôpitaux avant tout usage réel.

## 2. L'idée

Chaque machine porte une étiquette avec un QR code. On la scanne, on appuie sur deux boutons, et la bonne personne est prévenue.

| Qui | Son geste |
|---|---|
| **Infirmière** | Scanne et signale. Sans compte, sans rien installer, même sans réseau. |
| **Responsable d'hôpital** | Confirme la panne et choisit un technicien. |
| **Technicien** | Accepte, répare, note les pièces changées. |
| **Responsable d'hôpital** | Contrôle la machine, puis la remet en service. |
| **Agence nationale** | Voit la carte en direct et aide l'hôpital qui n'a plus de machine vitale. |

À l'écran, une machine en service est **debout**. En panne, elle **tombe**. Réparée et vérifiée, elle **se relève**. L'état se lit donc à la posture, à la couleur et au mot.

## 3. En quoi cela aide

**Pour l'infirmière.** Moins de quinze secondes pour prévenir. Un numéro pour suivre la réparation. Elle n'a plus à courir après une réponse.

**Pour le technicien.** Une liste triée : la machine vitale à l'arrêt passe avant le reste. L'histoire de la machine est dans son téléphone, même sans réseau.

**Pour le responsable.** Il sait ce qui attend sa décision. Une machine « réparée » ne resservira pas sans ses trois contrôles.

**Pour l'agence.** Quand la dernière couveuse d'un hôpital s'arrête, une alerte part et montre la machine la plus proche encore debout, à confirmer par téléphone. Les courbes montrent quel type de machine tombe le plus.

**Pour le pays.** Une histoire des pannes, qui aide à choisir quoi acheter, quoi réparer et où envoyer des pièces.

### Ce que Telema ne fait pas

Telema ne remplace pas une procédure d'urgence. Il ne contient aucune donnée de patient. Il ne décide pas à la place des personnes : il leur dit ce qui est tombé, et depuis quand.

## 4. Ce qu'on peut faire aujourd'hui

- Signaler par QR code ou par code court, avec ou sans réseau, en français ou en lingala (traduction à relire).
- Suivre une réparation avec un numéro.
- Gérer les pannes, les machines, la maintenance, les étiquettes et l'import d'un inventaire CSV.
- Voir la carte de Kinshasa par commune, puis celle du pays par province, en direct.
- Lire les graphiques : machines debout, pannes et remises en service, types touchés, six mois de vie d'une machine.
- Sortir un rapport du mois en PDF ou en CSV.
- Demander un compte, l'accepter ou le refuser, avec un e-mail dans les deux cas.
- Relier un autre logiciel par une API et par FHIR R4, le format d'échange des logiciels de santé.

![Une couveuse, la dernière de l'hôpital, vient de tomber](captures/derniere-couveuse.png)

## 5. De Kinshasa au pays

1. **Un hôpital.** Étiqueter les machines, former une équipe, mesurer pendant un mois.
2. **Kinshasa.** Les 24 communes sont déjà dessinées. On ajoute les hôpitaux un par un.
3. **Les provinces.** Les 26 provinces sont prêtes. Un nouvel hôpital, c'est une fiche, un compte et des étiquettes. Le code ne change pas.

Pour savoir si cela marche, on regarderait quatre choses : le temps entre la panne et le premier signalement, le temps jusqu'à la remise en service, la part des machines debout, et le nombre de pannes qui reviennent.

## 6. Comment c'est construit

```
 Téléphone                     Ordinateur
 signaler, réparer             hôpital, agence, administrateur
 garde les envois sans réseau  carte, graphiques, rapports
        |                             |        ^
        v                             v        |  « quelque chose a changé »
 +------------------ serveur Laravel ------------------+
 |  règles du métier  ->  PostgreSQL                   |
 |  file d'attente    ->  e-mails, SMS                 |
 |  horloge           ->  relances, sauvegardes        |
 +-----------------------------------------------------+
```

| Partie | Technologie | Pourquoi ce choix |
|---|---|---|
| Serveur | Laravel 13, PHP 8.4 | Droits, files d'attente, e-mails et tests déjà solides |
| Base | PostgreSQL | Elle refuse elle-même deux pannes ouvertes pour une machine, et la modification du journal |
| Écrans | React 19, TypeScript, Inertia, Tailwind 4 | Des pages rapides, avec des types vérifiés |
| Téléphone | Application web avec service worker et IndexedDB | S'ouvre et garde les signalements sans réseau. Environ 84 Ko de JavaScript |
| Direct | Laravel Reverb (WebSocket) | Sur notre propre serveur, sans service payant |
| Carte | MapLibre, OpenStreetMap, geoBoundaries | Libre, sans clé, sans appel à un site extérieur |
| Graphiques | SVG écrit pour le projet | Pas de bibliothèque lourde. Chaque graphique a son tableau de chiffres |
| Échanges | API REST avec jetons, FHIR R4 | Lisible par d'autres logiciels de santé |
| Tests | Pest, Vitest, Playwright, axe | Règles, hors ligne, parcours complets, accessibilité |

Il n'y a pas d'intelligence artificielle dans le produit. Chaque alerte suit une règle écrite, affichée à côté d'elle : « Pourquoi cette alerte ? ».

### Trois difficultés résolues

**Le réseau coupé au mauvais moment.** Le serveur a reçu le signalement, mais sa réponse s'est perdue : le téléphone renvoie. Chaque envoi porte un identifiant créé par le téléphone, donc le serveur reconnaît le doublon.

**Deux personnes signalent en même temps.** Le serveur les fait passer l'une après l'autre. La première crée la panne, la seconde la confirme.

**Le technicien a travaillé hors ligne pendant que la panne changeait.** Rien n'est écrasé. Les deux versions sont gardées, et le responsable choisit.

## 7. La sécurité

- **Sans compte**, on peut seulement lire le site, signaler une panne et suivre une réparation. Le suivi ne montre aucun nom de personne.
- **Avec un compte**, on voit seulement son hôpital. Chaque lecture est vérifiée par le serveur, pas seulement par l'écran.
- **Personne ne s'inscrit seul.** L'agence accepte chaque demande.
- **Le journal ne se modifie pas.** La base elle-même le refuse.
- **La démonstration en ligne est fermée à part** : pas de compte administrateur, pas de photo, aucun e-mail envoyé, remise à zéro chaque nuit.

Le détail est dans [SECURITE.md](../SECURITE.md).

## 8. Ce qui reste à faire

Les limites sont écrites sans détour dans [LIMITES.md](../LIMITES.md). Les principales :

- essayer sur de vrais téléphones d'entrée de gamme ;
- faire relire le lingala par une personne dont c'est la langue ;
- obtenir l'accord d'un hôpital et de l'autorité de santé, avec une étude de protection des données ;
- faire vérifier la sécurité par une personne extérieure.

## 9. Essayer

Le [README](../README.md) explique l'installation en quatre commandes. La page `/demo` raconte l'histoire en 90 secondes, puis propose d'entrer dans la peau d'un responsable, d'un technicien ou de l'agence.
