# D04.08 — Chargement et reprise

## 1. Choisir et vérifier

Dans Edge ou Chrome, Charger une partie ouvre le sélecteur de fichier
`.drmaison`. Le menu vérifie la taille, l'enveloppe chiffrée, les quatre
versions et la cohérence complète de l'état. Un fichier ancien, corrompu,
incompatible ou indisponible est refusé sans modification.

Le résumé présente le fichier, le groupe, la classe, l'effectif, le patient,
la difficulté, le chapitre, la date de sauvegarde et le statut. Aucune
partie ne démarre à ce stade. Annuler revient au menu sans écriture.
Annuler Changer de fichier conserve la sélection précédente.

## 2. Reprendre explicitement

Reprendre demande l'autorisation d'écriture du fichier depuis le bouton.
Un refus conserve le résumé pour réessayer ou annuler. Le fichier est
relu avant ouverture : s'il a changé depuis le résumé, il faut le choisir
à nouveau. L'initialisation du gestionnaire ne réécrit pas la sauvegarde.
Elle ne rejoue pas les événements déjà enregistrés.

Le dernier lieu connu et découvert est repris à un point d'arrivée
prédéfini, sans mémoriser les coordonnées exactes. Un lieu absent ou
inconnu ramène à l'accueil. Avec PAT001 confirmé au QG, la reprise se
fait au QG et conserve le choix définitif du patient.

Une sauvegarde Debut sans patient reste chargeable. Lors de la confirmation
au QG, le navigateur demande de sélectionner le dossier contenant ce
fichier : le dossier final, son parent ou la racine contenant Dr Maison
sont acceptés. L'identité du fichier est contrôlée, pas seulement son nom.
Cette recherche ne crée aucun dossier.

## 3. Consultation et limites

Une partie terminée propose Consulter : aucune permission d'écriture,
aucune action d'aventure et aucune modification du fichier. L'écran minimal
présente le groupe et le patient. Depuis D04.12, le journal, l'inventaire
et le lecteur y sont [accessibles en lecture seule](consultation-fin.md).
La fin technique ne constitue pas un verdict
médical. Depuis D04.09, elle est atteignable par le parcours technique.

Depuis D04.09, le chargeur vérifie les objectifs et missions du
[scénario technique](../architecture/progression-technique.md), leurs
acquisitions, le journal et les événements. Les dialogues obligatoires
en attente reprennent depuis leur début ; une transition non acquittée
est réaffichée avant toute exploration. Une obligation inconnue ou un
parcours incohérent est refusé. Les versions 0.1.0 et PROTO_D04 v1 sont
incompatibles avec le nouveau jeu 0.2.0 et PROTO_D04 v2, sans migration.

Si une interruption a laissé un Debut avec patient confirmé, le résumé
signale le renommage à terminer au QG. Une destination préexistante reste
refusée. Si une copie PAT001 valide existe déjà, elle peut être choisie
séparément ; aucun doublon résiduel n'est supprimé automatiquement après
fermeture du navigateur.

## 4. Fichiers et vérifications

| Fichier | Responsabilité |
|---|---|
| `assets/js/systems/LoadGameService.js` | Inspection, résumé vérifié, permissions, session et recherche du dossier |
| `assets/js/ui/MainMenuPanel.js` | Choix, résumé, annulation et confirmation de reprise |
| `assets/js/ui/saveSummary.js` | Affichage du résumé avec du texte uniquement |
| `assets/js/scenes/MenuScene.js` | Orientation vers exploration ou consultation |
| `assets/js/scenes/HospitalScene.js` | Lieu de reprise et confirmation après chargement de Debut |
| `assets/js/scenes/ConsultationScene.js` et `assets/js/ui/ConsultationPanel.js` | Consultation minimale en lecture seule |
| `tests/unit/load-game.test.mjs` | Douze tests avec fichiers simulés en mémoire |

Les tests vérifient les permissions, les refus, l'absence de réécriture,
la consultation, le lieu de reprise, l'identité du dossier, le renommage
après chargement et le parcours du menu. Ils ne reproduisent pas les
fenêtres natives ni les opérations sur un disque réel.

### Essai local à confirmer

1. Recharger le site local dans Edge ou Chrome. Cliquer sur Charger une partie.
2. Choisir un fichier PAT001 d'essai et vérifier le résumé, puis Annuler.
3. Le sélectionner à nouveau, cliquer sur Reprendre et autoriser l'écriture.
4. Vérifier l'arrivée au QG, le patient confirmé et l'absence de nouveau fichier.
5. Recharger la page puis tester une sauvegarde Debut : accueil, choix au QG,
   sélection du dossier contenant le même fichier et renommage PAT001.
6. Vérifier qu'un fichier invalide est refusé sans entrée dans le jeu.

Voir le [suivi D04](../decisions/D04_progression_reprise.md) et le
[gestionnaire de sauvegarde](../architecture/gestion-sauvegarde.md).
