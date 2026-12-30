# D05.04 — Lieux et accès de C1

## 1. Version active et périmètre

Le menu utilise désormais le profil C1 : jeu 0.3.0, format de partie
1.1, entrée C1_ENTRY v1 puis PAT001 v6. Créer une nouvelle partie pour
ces essais. Les anciens fichiers 0.2.0 restent intacts et sont refusés
par le menu actuel, sans migration.

Cette étape raccorde le menu, la confirmation du patient, le chargement
et les lieux au modèle C1. Les interfaces du dossier et de l'examen
initial restent à D05.05, l'interrogatoire à D05.06, les ouvrages à
D05.07 et le choix d'hypothèses à D05.08. Le prototype signale leur
indisponibilité ; aucune interaction provisoire ne simule leur validation.

## 2. Cinq pièces techniques

Le QG sert de carrefour. Toutes les pièces utilisent les collisions,
déplacements à quatre directions et interactions de proximité du socle.
Les formes et décors restent provisoires ; il ne s'agit pas du plan
définitif de l'hôpital.

| Passage du QG | Destination | Condition |
|---|---|---|
| Gauche | Accueil | Retour autorisé après l'accès initial au QG |
| Droite | Chambre de PAT001 | Patient confirmé et transition P vers C1 acquittée |
| Haut | Bibliothèque | Première consultation du dossier en chambre acquise |
| Bas | Laboratoire — documentation | Même droit documentaire, sans analyse jouable |

Chaque pièce périphérique possède un passage retour au QG, du côté
opposé. Les ouvertures correspondent aux portes dans les quatre murs.
Les points d'arrivée sont à l'intérieur de la pièce et hors de la zone
de retour, avec orientation vers l'intérieur.

Un passage autorisé est vert et déclenche automatiquement la transition
au franchissement. Une porte fermée est orange, porte le libellé Fermé
et bloque physiquement l'avatar. Espace ou clic à proximité ouvre une
explication ; aucun déplacement vers un lieu non autorisé n'est effectué.
Une interaction à distance conserve le refus Rapprochez-vous.

La mini-carte représente uniquement les lieux connus et le lieu actuel.
Elle reste passive, sans itinéraire ni navigation rapide. Les obligations,
interfaces ouvertes et erreurs de sauvegarde continuent de suspendre
les transitions et commandes du monde.

## 3. Création, confirmation et reprise

Le contrôleur du menu fournit explicitement les services C1 à l'interface
commune. La création initialise la sauvegarde 1.1 avant le monde.
La confirmation applique l'événement clinique puis utilise le même
gestionnaire de copie vérifiée et retrait pour remplacer Debut par PAT001.
Elle ne rend pas le dossier lisible avant la première visite prévue.

L'inspection charge le codec et le validateur C1, affiche le résumé
avant reprise, puis renouvelle l'autorisation d'écriture. La réouverture
d'un fichier inchangé n'effectue aucune nouvelle écriture. Le lieu
enregistré est résolu vers son point d'arrivée autorisé ; un dialogue
obligatoire prend priorité sur une demande de pièce différente.

Les anciens constructeurs et profils D04 restent disponibles pour les
tests de régression du socle. Ils ne constituent pas une option de secours
dans le menu de jeu actif. La version d'application affichée vient de
la même définition 0.3.0 que le modèle clinique.

## 4. Limite visible de cette étape

Une nouvelle partie peut terminer l'accueil, confirmer PAT001 et entrer
en chambre. Le dossier n'est pas encore consultable dans l'interface :
les deux portes documentaires restent donc normalement fermées lors
de l'essai utilisateur de D05.04. Aucun bouton de déblocage de test n'est
ajouté. Leurs états ouverts sont contrôlés dans les tests à partir
d'un état C1 où la lecture a été acquise dans le modèle.

Les archives montrent l'attribution du dossier et les droits acquis,
avec une indication de consultation indisponible. Aucun lien du journal
ou de l'inventaire ne contourne la première lecture physique. Aucun
symptôme, résultat ou réponse interne n'est révélé par ces vues provisoires.

Le chargement d'un état C1 plus avancé reste cohérent avec le contrat :
la frontière C2 est une obligation sans bouton Continuer actif, avec
archives, aide et retour menu. Elle n'est pas une fin médicale ni un
passage vers une scène absente.

## 5. Fichiers et vérifications

| Fichier | Responsabilité |
|---|---|
| `assets/js/config/hospitalRooms.js` | Plan, passages, points d'arrivée et résolution des accès |
| `assets/js/systems/ClinicalSessionService.js` | Services C1 de création, inspection et confirmation |
| `assets/js/scenes/MenuScene.js` et `ui/MainMenuPanel.js` | Sélection explicite des services actifs |
| `assets/js/scenes/HospitalScene.js` | Pièces, murs, portes, collisions et interactions |
| `assets/js/systems/NewGameService.js`, `LoadGameService.js`, `PatientConfirmationService.js` | Primitives de fichiers et injection du profil |
| `assets/js/systems/ProgressionPersistence.js` | Raccordement des commandes cliniques et réessais |
| `assets/js/ui/interfaceContent.js` et `GameHud.js` | Objectifs, aide et mini-carte C1 |
| `assets/js/systems/ResourceSystem.js` et `ui/ArchiveViews.js` | Présentation provisoire des ressources attribuées, sans ouverture anticipée |
| `tests/unit/clinical-world.test.mjs` | Dix tests de contrôleurs, accès et construction de scène simulée |

Les tests vérifient le vrai contrôleur de menu avec un DOM simulé,
la confirmation et le renommage, la reprise 1.1, le refus 0.2.0, les
passages réciproques, les conditions, les murs, les points d'arrivée,
les interactions provisoires et le nettoyage des écouteurs. La physique
et le rendu sont simulés : ils restent à confirmer dans le navigateur.

### Essai local à confirmer dans Edge ou Chrome

1. Recharger le site et créer une nouvelle partie fictive.
2. À l'accueil, constater le verrou du passage vers le QG ; terminer
   le dialogue puis emprunter le passage devenu vert.
3. Au QG, confirmer PAT001. Après la vérification du renommage,
   continuer vers C1 et fermer la notification d'objectif.
4. Repérer les quatre portes : accueil à gauche, chambre à droite,
   bibliothèque en haut et documentation du laboratoire en bas.
5. Approcher une porte documentaire fermée et interagir : explication
   sur la première consultation du dossier, avatar immobilisé dans
   la fenêtre, puis reprise normale après fermeture.
6. Passer en chambre puis revenir au QG. Vérifier les arrivées du bon
   côté, sans retour immédiat ni déplacement diagonal.
7. Interagir avec le patient : l'indisponibilité du dossier est normale
   à cette étape et ne doit accomplir aucun objectif.
8. Revenir au menu, charger le même fichier 1.1 et reprendre : retrouver
   le dernier lieu enregistré et PAT001 confirmé, sans nouveau fichier.

Voir le [contrat C1](../architecture/contrat-c1.md) et le
[suivi D05](../decisions/D05_investigation_C1.md).
