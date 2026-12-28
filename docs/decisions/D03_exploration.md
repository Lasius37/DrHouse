# D03 — Prototype d'exploration

## 1. D03.00 — Cadrage

Statut : proposition de cadrage à valider par Guillaume avant
implémentation. D02 est clôturé ; aucun code de D03 n'est encore ajouté.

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

## 2. Périmètre proposé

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

## 5. Fichiers et organisation envisagés

| Emplacement | Rôle envisagé |
|---|---|
| `assets/js/scenes/HospitalScene.js` | Scène du prototype ; fichier actuellement vide |
| `assets/js/scenes/BootScene.js` | Démarrage de l'exploration après chargement réussi |
| `assets/js/config/phaserConfig.js` | Enregistrement de la scène et configuration physique si retenue |
| `assets/js/systems/` | Déplacements et interactions réutilisables, selon le besoin constaté |
| `assets/js/ui/` | Interface de dialogue HTML |
| `assets/css/main.css` | Présentation et interaction avec la superposition HTML |

Les responsabilités détaillées et les noms des modules supplémentaires
seront expliqués au moment de chaque étape. Les fichiers vides
`GameState.js` et `EventBus.js` ne sont pas à remplir par anticipation.
Les cinq JSON existants et les classeurs ne nécessitent aucune modification.

## 6. Choix proposés à valider

1. Employer des rectangles et couleurs provisoires, sans production
   de graphismes définitifs, pour concentrer le chantier sur Phaser.
2. Utiliser Phaser Arcade Physics pour les collisions simples avec
   les murs et obstacles, sans gravité, dans un monde vu de dessus.
3. Commencer par une scène HospitalScene réutilisée pour les deux
   pièces : changer de pièce ne signifie pas changer de chapitre.

Ces choix sont des propositions techniques, pas des arbitrages déjà
inscrits au GDD. Leur approbation permet de commencer D03.01.

## 7. Suivi

- D03.00 : document préparé, en attente de validation.
- D03.01 à D03.07 : non commencés.
- Aucun nouveau moteur, aucune dépendance et aucun code de jeu ajoutés
  pendant ce cadrage.
