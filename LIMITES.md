# Limites

## Reporté, à votre demande

- **Déploiement.** Rien n'est en ligne. Le code vérifie ses réglages et sauvegarde sa base, mais aucun serveur n'est choisi.
- **Copie des sauvegardes ailleurs.** Elles restent sur le serveur, et les photos n'y sont pas : à copier sur une autre machine.

## À savoir

- **Hors ligne et caméra demandent HTTPS ou `localhost`.** C'est une règle des navigateurs. Avec `npm run local -- --reseau`,
  un téléphone ouvre le site en `http://` : il peut signaler, mais ne peut ni garder la page sans réseau, ni utiliser le
  scanner intégré. L'appareil photo du téléphone, lui, lit le QR code sans problème.
- **La première ouverture demande du réseau.** Sans réseau, seul un téléphone qui a déjà ouvert Telema une fois peut signaler.
- **Envoi page fermée.** Avec Chrome (Android, ordinateur), le navigateur envoie seul un signalement en attente, quand il le
  décide. Sur iPhone et Firefox, il part à la réouverture. Les gestes du technicien demandent toujours une page ouverte.
  Un téléphone qui efface les données du navigateur efface aussi ce qui n'est pas parti.
- **SMS.** Rien n'est envoyé : les textes vont dans le journal. Le pilote HTTP est testé avec un faux serveur, jamais avec un vrai opérateur.
- **WhatsApp.** Le bouton ouvre WhatsApp avec un message prêt ; il n'envoie rien tout seul.
- **Commentaires dans la démonstration en ligne.** Un visiteur peut écrire un mot que les autres comptes de test verront
  jusqu'à la remise à zéro de la nuit.
- **Communes.** Elles existent pour Kinshasa seulement. Ailleurs, un hôpital a une ville et une province.
- **Distances.** Elles sont à vol d'oiseau, pas par la route.
- **« Une machine debout ailleurs »** veut dire « déclarée debout ». Telema ne sait pas si elle est libre. L'écran demande de téléphoner.

## Pas vérifié

- **Vrais téléphones.** GitHub rejoue les parcours dans Chromium, Firefox et WebKit (le moteur de Safari). Aucun appareil
  physique n'a été essayé, ni le vrai Safari d'un iPhone.
- **Lecteurs d'écran.** Les contrôles automatiques axe passent et le clavier est testé. NVDA et TalkBack n'ont pas été essayés.
- **Lingala.** Les textes doivent être relus par une personne dont c'est la langue avant tout usage.
- **FHIR.** Le validateur officiel de HL7 accepte la structure des exports, sans contrôle des terminologies en ligne. Aucun
  autre logiciel de santé n'a encore été relié.
- **Charge.** 300 téléphones simulés, 30 à la fois, sur une même machine : 300 signalements reçus, aucune perte, une seule
  panne (`scripts/charge.mjs`). C'était sur un ordinateur portable, avec le petit serveur de PHP qui répond à une demande à
  la fois : la moitié des réponses prenait plus de 3 secondes. À refaire sur le vrai serveur.
- **Nom.** La disponibilité de « Telema » (marque, domaine) n'a pas été vérifiée.

## Avant un usage réel

Il faudrait l'accord des hôpitaux et de l'autorité de santé, une étude de protection des données, un audit de sécurité
extérieur, des sauvegardes testées et une personne de garde. Telema ne remplace pas une procédure d'urgence.
