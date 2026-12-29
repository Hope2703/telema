# Limites

## Reporté, à votre demande

- **Déploiement.** Pas d'image Docker, de HTTPS, d'intégration continue ni de sauvegarde automatique. Tout tourne en local.

## À savoir

- **Hors ligne et caméra demandent HTTPS ou `localhost`.** C'est une règle des navigateurs. Avec `npm run local -- --reseau`,
  un téléphone ouvre le site en `http://` : il peut signaler, mais ne peut ni garder la page sans réseau, ni utiliser le
  scanner intégré. L'appareil photo du téléphone, lui, lit le QR code sans problème.
- **La première ouverture demande du réseau.** Sans réseau, seul un téléphone qui a déjà ouvert Telema une fois peut signaler.
- **L'envoi automatique demande une page ouverte.** Si la page est fermée, le signalement reste gardé et part à la
  réouverture. Un téléphone qui efface les données du navigateur efface aussi ce qui n'est pas parti.
- **SMS.** Rien n'est envoyé : les textes vont dans le journal. Le pilote HTTP est testé avec un faux serveur, jamais avec un vrai opérateur.
- **WhatsApp.** Le bouton ouvre WhatsApp avec un message prêt ; il n'envoie rien tout seul.
- **Demandes de compte.** L'agence voit un compteur dans son menu, mais ne reçoit pas d'e-mail à chaque demande. La personne
  refusée n'est pas prévenue par Telema.
- **Communes.** Elles existent pour Kinshasa seulement. Ailleurs, un hôpital a une ville et une province.
- **Distances.** Elles sont à vol d'oiseau, pas par la route.
- **« Une machine debout ailleurs »** veut dire « déclarée debout ». Telema ne sait pas si elle est libre. L'écran demande de téléphoner.

## Pas vérifié

- **Vrais téléphones.** Tests faits dans Chromium aux tailles 360, 768, 1366 et 1440 px. Ni Safari (iPhone), ni Firefox, ni un
  appareil physique n'ont été essayés.
- **Lecteurs d'écran.** Les contrôles automatiques axe passent et le clavier est testé. NVDA et TalkBack n'ont pas été essayés.
- **Lingala.** Les textes doivent être relus par une personne dont c'est la langue avant tout usage.
- **FHIR.** L'export a passé un contrôle de structure R4 avec la bibliothèque `fhir` (npm). Le validateur officiel HL7
  demande Java, absent de cet ordinateur : il reste à passer.
- **Charge.** Aucun test avec des centaines d'utilisateurs en même temps.
- **Nom.** La disponibilité de « Telema » (marque, domaine) n'a pas été vérifiée.

## Avant un usage réel

Il faudrait l'accord des hôpitaux et de l'autorité de santé, une étude de protection des données, un audit de sécurité
extérieur, des sauvegardes testées et une personne de garde. Telema ne remplace pas une procédure d'urgence.
