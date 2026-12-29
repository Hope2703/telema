# Présenter Telema en 90 secondes

## Avant

1. Lancez `npm run local`, puis MailHog si vous voulez montrer les e-mails.
2. Ouvrez <http://localhost:8000/demo> en plein écran (F11).
3. C'est prêt : l'histoire repart toujours des mêmes données. Pour tout remettre à zéro, entrez comme administrateur, puis
   appuyez sur « Réinitialiser » dans cette page.

## Pendant

Appuyez sur « Lancer l'histoire ». Elle avance seule. « Pause » et « Étape suivante » vous laissent le temps de répondre.

| Temps | À l'écran | À dire |
|---|---|---|
| 0 s | L'infirmière ouvre la fiche de la couveuse | « Une couveuse s'arrête. Aujourd'hui, l'information part sur un papier ou un appel. Ici, elle scanne le code collé dessus. Pas de compte, rien à installer. » |
| 9 s | Le réseau est coupé | « Dans beaucoup de salles, il n'y a pas de réseau. Je le coupe. » |
| 17 s | Deux appuis | « Elle ne marche plus. Elle chauffe trop. C'est tout. » |
| 26 s | Le signalement attend | « Il est gardé dans le téléphone. Regardez la carte : l'agence ne sait encore rien. » |
| 35 s | Le réseau revient, la machine tombe sur la carte | « Le réseau revient. Personne n'a rien touché. » *Laissez un silence.* |
| 43 s | « C'était la dernière couveuse en service de cet hôpital » | « Ce n'est pas une panne de plus. Il n'y a plus aucune couveuse debout ici. Et voici la plus proche qui marche. » |
| 56 s | Assignation, réparation | « Le responsable choisit un technicien. Chaque geste entre dans un journal que personne ne peut modifier. » |
| 72 s | La machine reste couchée | « Réparée ne veut pas dire sûre. Elle reste couchée. » |
| 80 s | La machine se relève | « Le responsable contrôle trois points. Elle se relève. Telema, en lingala, veut dire : lève-toi. » |

Phrase de fin : « C'est une démonstration non officielle, avec des données fictives. Tout ce que vous avez vu est passé par
le vrai serveur. »

## Si on vous laisse plus de temps

- **Sur un téléphone de la salle** : lancez `npm run local -- --reseau`, puis « Essayer avec mon téléphone ».
- **Sans doublon** : signalez deux fois la même machine depuis deux téléphones. Une panne, deux confirmations.
- **Les droits** : connectez-vous avec `responsable2`. L'hôpital de `responsable1` n'existe pas pour lui.
- **Les e-mails** : <http://localhost:8025>.

- **Kinshasa, puis le pays** : entrez comme agence. La carte s'ouvre sur les communes ; « Tout le pays » montre l'extension.
- **Ouvrir un compte** : « Demander un compte » sur le site, puis « Accepter » dans « Comptes ». L'e-mail arrive dans MailHog.

## Plan B, sans Internet

Rien ne vient d'Internet : ni la carte, ni les polices, ni les images. Coupez le Wi-Fi, la démonstration marche pareil sur
l'ordinateur.

- **Le direct est coupé ?** L'écran passe seul à une actualisation toutes les 15 secondes. Dites-le, c'est un point fort.
- **Une étape bloque ?** « Recommencer » relance l'histoire depuis le début.
- **« Un autre visiteur joue l'histoire » ?** Une seule histoire à la fois. Attendez 45 secondes.
- **L'ordinateur lâche ?** Racontez avec les images de `docs/captures`, dans l'ordre : `signalement`, `hors-ligne`, `derniere-couveuse`, `national`.

## Questions probables du public

- **« C'est utilisé dans un hôpital ? »** Non. C'est une démonstration, avec des hôpitaux inventés.
- **« Et les patients ? »** Aucune donnée de patient. L'écran rappelle de ne pas en écrire et de ne photographier personne.
- **« Et si quelqu'un s'amuse à signaler ? »** Les envois sont limités par appareil et par adresse. Le responsable peut
  rejeter une panne avec un motif, et la machine se relève.
