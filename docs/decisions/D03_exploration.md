# D03 — Prototype d'exploration

## 1. D03.00 — Cadrage

Statut : chantier clôturé techniquement après validation des étapes
par Guillaume. Le prototype local répond au périmètre L1 retenu.

Ce chantier correspond au lot L1 « Prototype exploration » de
`GDD/GDD_03_Inventaire_fonctionnel.md`, section 6. Le code D03 désigne
ici un chantier de développement, distinct du code D03 « Domicile et
indices » de l'inventaire conceptuel des données du GDD.

Objectif : disposer d'un prototype technique réutilisable permettant
de déplacer un avatar, de circuler entre deux pièces et de dialoguer
avec un PNJ, tout en séparant le monde Phaser de l'interface HTML.

Références : GDD_03, S03 à S06 et S15 ; GDD_05, MC01.01 à MC01.07,
MC02.09 et MC03.03. La formation Phaser de GDD_03 section 6.1 guide
l'ordre des étapes.

## 2. Périmètre réalisé

1. Deux petites pièces avec des formes et couleurs provisoires,
   explicitement présentées comme un prototype technique.
2. Un avatar vu de dessus, contrôlé par les flèches du clavier.
3. Des murs, un obstacle fixe et un PNJ stationnaire bloquants.
4. Une porte accessible reliant les pièces : transition automatique
   au franchissement, avec des points d'apparition définis.
5. Une interaction de proximité avec le PNJ, par Espace ou clic gauche.
6. Un dialogue HTML superposé au monde, suspendant les déplacements,
   puis un retour à l'exploration au même endroit.

Le prototype conserve le chargement de données de D02 comme préalable
au démarrage. Il n'utilise pas les vérités internes de PAT001 dans
les dialogues techniques. Aucun contenu médical nouveau n'est requis.

Les menus de partie, la progression par chapitre, la sauvegarde,
le journal, l'inventaire, les analyses et le verdict restent hors de
ce chantier. L2 et les lots suivants seront cadrés séparément.

## 3. Règles à respecter

1. Déplacement continu à vitesse constante, arrêt au relâchement,
   quatre directions ; aucun sprint ni déplacement par clic.
2. Petites salles intégralement visibles et centrées, sans zoom
   dynamique. La caméra suiveuse des grands espaces reste pour
   une extension ultérieure.
3. Collision de l'avatar plus petite que sa représentation graphique ;
   portée d'interaction distincte et paramétrable ; aucune poussée.
4. Une interaction exige la proximité. Une tentative de clic à distance
   indique « Rapprochez-vous », sans déplacer automatiquement l'avatar.
5. Une seule interaction par action. Espace privilégie la cible devant
   l'avatar puis la plus proche ; le clic vise la cible choisie à portée.
6. Le dialogue suspend les commandes du monde. Sa fermeture est explicite
   via Continuer ; Espace permet d'avancer les répliques. Ni Échap ni
   un clic extérieur ne ferment implicitement le dialogue obligatoire.
7. La fermeture ne déclenche pas aussitôt une nouvelle interaction ;
   la reprise ne produit pas de déplacement involontaire.
8. Les déplacements et interactions du prototype n'entament aucun
   temps médical et ne modifient pas les données sources chargées.

## 4. Découpage et vérifications

| Étape | Travail | Vérification avant de poursuivre |
|---|---|---|
| D03.00 | Cadrage | Périmètre et choix de prototype approuvés |
| D03.01 | Scène d'exploration, avatar et clavier | Affichage après chargement réussi, flèches, arrêt et vitesse constante |
| D03.02 | Limites et collisions | Murs, obstacle et PNJ infranchissables, aucun blocage anormal |
| D03.03 | Deux pièces et porte | Aller-retour, apparition hors obstacle, absence de rebond de transition |
| D03.04 | Cibles et proximité | Espace/clic, refus à distance, priorité et absence de double déclenchement |
| D03.05 | Dialogue HTML et retour au monde | Exploration suspendue, progression explicite, reprise sans action parasite |
| D03.06 | Contrôle d'ensemble et documentation | Parcours technique complet, erreurs de chargement préservées, génération Jekyll |
| D03.07 | Clôture | Résultats, limites et suite consignés |

## 5. Fichiers et organisation

| Emplacement | Rôle |
|---|---|
| `assets/js/scenes/HospitalScene.js` | Scène du prototype, avatar et commandes clavier |
| `assets/js/scenes/BootScene.js` | Démarrage de l'exploration après chargement réussi |
| `assets/js/config/phaserConfig.js` | Enregistrement des scènes et activation d'Arcade Physics sans gravité |
| `assets/js/systems/InteractionSystem.js` | Distance et sélection des cibles |
| `assets/js/ui/DialoguePanel.js` | Interface de dialogue HTML et événements clavier |
| `assets/css/main.css` | Présentation et interaction avec la superposition HTML |
| `tests/unit/exploration.test.mjs` | Sept tests de logique reproductibles |
| `docs/guides/prototype-exploration.md` | Commandes, contrôles et limites |

Les fichiers `GameState.js` et `EventBus.js` restent vides : aucune
progression de partie n'est implémentée par anticipation. Les JSON
existants et les classeurs n'ont pas été modifiés par ce chantier.

## 6. Choix retenus

1. Employer des rectangles et couleurs provisoires, sans production
   de graphismes définitifs, pour concentrer le chantier sur Phaser.
2. Utiliser Phaser Arcade Physics pour les collisions simples avec
   les murs et obstacles, sans gravité, dans un monde vu de dessus.
3. Commencer par une scène HospitalScene réutilisée pour les deux
   pièces : changer de pièce ne signifie pas changer de chapitre.

Ces choix techniques sont retenus pour ce prototype ; ils ne changent
pas les règles fonctionnelles du GDD.

## 7. Suivi

- D03.00 : validé.
- D03.01 : scène HospitalScene, avatar provisoire et flèches implémentés ;
  16 combinaisons clavier, arrêt, vitesse constante et démarrage
  conditionnel contrôlés en mémoire. Génération Jekyll réussie.
  L'affichage et les déplacements ont ensuite été confirmés par Guillaume.
- D03.02 : quatre murs, un mobilier et un PNJ stationnaire ajoutés sous
  forme de corps statiques Arcade Physics. L'avatar possède un corps
  réduit de 24 × 28 pixels, distinct de sa représentation de 32 × 44.
  Les contrôles en mémoire vérifient les corps statiques, le raccordement
  du collider, l'apparition hors obstacle et des passages libres autour
  du mobilier et du PNJ. Génération Jekyll réussie. Ces contrôles ne
  remplacent pas un essai du moteur physique dans le navigateur.
  Guillaume a ensuite confirmé les collisions dans le prototype local.
- D03.03 : deux pièces techniques (Accueil et Bureau), porte verte
  accessible automatiquement, fondu court et arrivée prédéfinie hors
  de la porte, orientée vers la pièce. HospitalScene est redémarrée avec
  l'identifiant de la destination ; le registre des données est conservé.
  Les transitions répétées sont bloquées pendant le fondu.
  Les contrôles en mémoire vérifient les deux destinations, l'ouverture
  libre, les arrivées hors obstacles et déclencheurs, et la transition
  unique. Génération Jekyll réussie. Étape validée par Guillaume.
- D03.04 : sélection et distance isolées dans
  `assets/js/systems/InteractionSystem.js`, sans dépendance à Phaser.
  Portée de 96 pixels entre les centres des représentations ; priorité
  aux cibles devant l'avatar, puis à la plus proche. Le PNJ affiche une
  indication atténuée à distance, active à portée. Espace ou clic gauche
  déclenchent un retour technique ; hors portée, « Rapprochez-vous ».
  Un appui maintenu ne se répète pas et les entrées simultanées sont
  limitées à une interaction par image. Aucun déplacement automatique.
  Le dialogue modal est ensuite raccordé à D03.05. Les contrôles en mémoire
  vérifient la limite de portée, les quatre orientations, les priorités,
  l'indication de proximité, le refus à distance, l'absence de répétition
  automatique et le dédoublonnage des entrées. Génération Jekyll réussie.
  Guillaume a ensuite confirmé les interactions dans le navigateur.
- D03.05 : `assets/js/ui/DialoguePanel.js` fournit une modale HTML native
  dans `#game-ui`, avec trois répliques techniques instantanées,
  Précédent et Continuer (Terminer à la dernière réplique). Espace avance
  sans répétition automatique ; Échap et clic extérieur ne ferment pas
  le dialogue. Les styles sont dans `assets/css/main.css`.
  HospitalScene suspend la physique et les entrées du monde, puis
  attend le relâchement des touches avant de rétablir les commandes.
  Les événements sont nettoyés à la fermeture et à l'arrêt de la scène.
  Les contrôles en mémoire couvrent progression, retour, dédoublonnage,
  fermeture explicite, suspension, reprise, perte de focus et nettoyage.
  Génération Jekyll réussie. Le test visuel automatisé a été interrompu :
  la vérification des adresses n'est pas prise en charge par l'outil
  pour Firefox sous Windows. Guillaume a ensuite confirmé l'essai local.
- D03.06 : sept tests de logique reproductibles réussis dans
  `tests/unit/exploration.test.mjs`, sans dépendance npm. Les substituts
  de DOM et de scène ne remplacent pas le rendu et le moteur physique.
  Le validateur D02 réussit toujours : sept JSON, 17/17 verdicts,
  avertissement historique P20 conservé. Génération Jekyll réussie.
  Le [guide du prototype](../guides/prototype-exploration.md) décrit les
  commandes, responsabilités et dix étapes de contrôle manuel.
- D03.07 : clôture technique consignée ; bilan, limites et suite précisés
  ci-dessous. README et état de l'architecture actualisés.
- Phaser Arcade Physics est activé sans gravité. L'avatar se déplace
  à 220 pixels logiques par seconde ; priorité horizontale si deux axes
  sont pressés, sans diagonale. Les touches opposées d'un même axe
  s'annulent. Une limite de monde le garde dans la zone visible ; les
  murs, le mobilier et le PNJ statiques ajoutent les collisions D03.02.
- BootScene démarre HospitalScene uniquement après chargement réussi.
  Aucun nouveau paquet installé, aucun JSON ni classeur modifié.

## 8. D03.07 — Bilan de clôture

1. Deux pièces accessibles par une porte automatique, avec apparition
   prédéfinie, orientation cohérente et transition sans rebond.
2. Avatar à quatre directions et vitesse constante, collisions avec
   les murs, le mobilier et le PNJ stationnaire.
3. Interaction Espace ou clic gauche à portée, indication de proximité
   et refus à distance, sans déplacement automatique.
4. Dialogue HTML à progression explicite, monde suspendu, retour au
   même endroit après relâchement des touches et nettoyage des événements.
5. Chargement des données D02 conservé comme préalable au démarrage.

Les sept tests de logique, le validateur des données et la génération
Jekyll ont réussi à D03.06. Les fichiers JavaScript générés et leurs
imports correspondent aux sources ; les dossiers internes et les tests
sont exclus du site. Les liens documentaires ont été vérifiés.

Guillaume a confirmé les étapes fonctionnelles dans le navigateur
local. Les tests Node utilisent des substituts : ils ne constituent
pas une exécution réelle du rendu, des collisions physiques ou du
focus natif. Le test visuel automatisé a été bloqué par la prise en
charge de Firefox sous Windows dans l'outil de contrôle.

### Limites conservées

- Formes, pièces et dialogues techniques provisoires ; aucune carte
  définitive ni scène narrative de PAT001 produite.
- Une seule cible PNJ par pièce. La priorité entre plusieurs cibles
  est vérifiée par les tests de logique, sans démonstration multi-PNJ.
- Ni grande carte ni caméra suiveuse ; aucune navigation hospitalière
  complète et aucune porte verrouillée ou ascenseur.
- Aucun chapitre, inventaire, journal, calcul de temps médical ou
  mécanisme de sauvegarde ; les 20 parcours PAT001 restent à exécuter
  dans le futur jeu.
- Pas de validation systématique de tous les navigateurs ni des postes
  du collège. Aucun déploiement public de D03 effectué par l'assistant.

### Suite prévue par le GDD

GDD_03 section 6 propose ensuite L2 « Socle progression et reprise » :
menus, équipe et patient, progression, aides, archives et sauvegarde.
Son périmètre doit être cadré avec Guillaume avant toute implémentation.
Cette clôture ne commence pas ce lot et ne réalise ni commit ni push.
