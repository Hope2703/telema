# Comprendre Telema

Pour un développeur qui prépare un entretien. Cinq idées, puis quinze questions.

## 1. Signaler sans réseau

**L'idée : écrire d'abord sur le téléphone, envoyer ensuite.**

À la première visite, un *service worker* (un petit programme que le navigateur garde) enregistre la page. Sans réseau, il
la rend à la place du serveur (`resources/js/field/sw.js`).

Quand l'infirmière appuie sur « Envoyer », le signalement entre dans une boîte d'envoi rangée dans IndexedDB, la base de
données du navigateur (`outbox.ts`). L'envoi se fait après. Il est retenté à l'ouverture, au retour du réseau, au retour
sur l'écran et toutes les 20 secondes. Fermer la page ne perd rien.

Selon la réponse : succès, on marque « reçu » ; panne du serveur, on garde et on retente ; refus définitif, on affiche la
raison. On ne dit jamais « envoyé » tant que le serveur n'a pas répondu.

## 2. Jamais de doublon

**Le piège : le serveur a reçu, mais sa réponse s'est perdue.** Le téléphone renvoie. Sans protection, on aurait deux pannes.

Trois protections, de la plus simple à la plus forte :

1. Le téléphone crée un identifiant unique (UUID) *avant* le premier envoi et garde le même à chaque essai.
   Le serveur reconnaît un identifiant déjà vu et répond « déjà reçu ».
2. Le serveur verrouille la ligne de la machine (`lockForUpdate`). Deux infirmières qui signalent au même instant passent
   l'une après l'autre : la première crée la panne, la seconde la confirme.
3. La base refuse elle-même deux pannes ouvertes pour une machine, avec un index unique partiel :
   `unique (machine_id) where status not in ('verified','rejected')`. Même un bug du code ne peut pas passer.

C'est l'*idempotence* : faire deux fois la même demande donne le même résultat qu'une seule.

## 3. Chacun voit seulement ce qu'il doit voir

Trois contrôles, tous sur le serveur. Cacher un bouton n'est pas une sécurité.

- **La route** vérifie le rôle (`EnsureRole`).
- **La liste** passe par un seul filtre, `visibleTo($user)`, qui ajoute « de mon hôpital ». Un compte sans hôpital ne voit rien.
- **L'objet** est vérifié avant toute lecture ou modification. Changer le numéro dans l'adresse ne sert à rien.

Le temps réel et l'API suivent les mêmes règles. L'agence gère les comptes, mais ne peut pas créer ni modifier un
administrateur : sinon elle pourrait se donner ses droits.

## 4. La carte réagit aussitôt

Quand une panne arrive, le serveur envoie « quelque chose a changé » par WebSocket (Reverb). **Le message ne contient pas
les données.** L'écran les relit ensuite par une requête normale, avec ses droits.

Deux avantages. Rien de sensible ne circule dans les messages. Et si le WebSocket est coupé, l'écran fait la même lecture
toutes les 15 secondes : un seul chemin à écrire et à tester (`resources/js/shared/live.ts`).

Le signal part après la fin de la transaction. Plus tôt, l'écran relirait l'ancien état. Et si Reverb est arrêté, le
signalement réussit quand même.

## 5. Parler aux autres logiciels : FHIR

FHIR est le format d'échange des logiciels de santé. Une machine y est une ressource `Device`.

Le piège est `Device.status`. On croit que `inactive` veut dire « en panne ». Il dit en fait si l'appareil fait encore partie
de l'hôpital. Telema garde donc `active` pendant une panne, réserve `inactive` aux machines réformées, et met l'état de
marche dans une *extension*, le mécanisme prévu par FHIR pour ajouter une information.

## Quinze questions probables

**1. Pourquoi deux applications React ?**
Inertia demande chaque page au serveur : impossible sans réseau. Le terrain a donc sa petite application, 83 Ko de JavaScript
compressé. Le reste utilise Inertia, plus simple à écrire.

**2. Pourquoi l'UUID est-il créé par le téléphone et pas par le serveur ?**
Parce que le serveur ne peut pas répondre quand le réseau est coupé. Et deux essais du même envoi doivent porter le même numéro.

**3. Pourquoi un verrou *et* un index unique ?**
Le verrou donne la bonne réponse : « confirmation » au lieu d'une erreur. L'index est le filet si un autre code oublie le verrou.

**4. Que se passe-t-il si deux personnes signalent hors ligne la même panne ?**
Deux UUID différents, donc deux signalements, mais une seule panne avec deux confirmations.

**5. Et si un vieux signalement arrive après la réparation ?**
Il porte son heure. S'il date d'avant la remise en service, il rejoint l'ancienne panne et la machine reste debout.

**6. Et si l'heure du téléphone est fausse ?**
Le téléphone envoie aussi son heure actuelle. Le serveur mesure l'écart avec la sienne et corrige.

**7. Que fait le technicien hors ligne si le responsable a changé la panne entre-temps ?**
Chaque action dit de quelle version elle part. Si la panne a changé, l'action devient un conflit : les deux versions sont
gardées et le responsable tranche.

**8. Pourquoi ne pas mettre les données dans le message temps réel ?**
Il faudrait refaire le contrôle des droits pour chaque destinataire, et maintenir deux chemins de données.

**9. Comment prouver que le journal ne peut pas être modifié ?**
Un déclencheur PostgreSQL refuse `UPDATE` et `DELETE`. Un test essaie et vérifie l'échec. Limite honnête : le propriétaire de
la base peut retirer ce déclencheur.

**10. Une page publique sans compte, n'est-ce pas risqué ?**
Elle permet peu : signaler et suivre avec un code. Le QR contient un jeton au hasard, pas un numéro qui se devine. Les envois
sont limités. La photo est redessinée par le serveur, ce qui enlève la position GPS.

**11. Pourquoi une file d'attente pour les e-mails ?**
L'infirmière ne doit pas attendre un serveur de messagerie. S'il échoue, on retente sans la déranger.

**12. Comment l'escalade part-elle une seule fois ?**
Une tâche passe chaque minute. Chaque alerte a une clé unique « panne + niveau » : la deuxième insertion est ignorée par la base.

**13. Pourquoi écrire « Pas assez de données » ?**
Une médiane sur trois réparations trompe. Sous un seuil, on ne montre pas le chiffre.

**14. Comment la remise à zéro est-elle empêchée sur une vraie base ?**
La route, la commande et le service vérifient chacun `DEMO_MODE`. Et le service refuse une base qui n'a pas été créée par la
démonstration.

**15. Que feriez-vous ensuite ?**
Essai sur de vrais téléphones d'entrée de gamme, relecture du lingala, validateur FHIR officiel, sauvegardes testées, puis un
essai dans un seul hôpital.
