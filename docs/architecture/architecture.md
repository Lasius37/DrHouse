
# Architecture technique de Dr Maison

## 1. Principes généraux

Dr Maison repose sur une architecture web statique, sans serveur
applicatif ni base de données distante.

Les principes retenus sont les suivants :

- Application monopage (SPA).
- Séparation des données, de la logique et de la présentation.
- Organisation modulaire du code JavaScript.
- Réutilisation des composants et des mécaniques communes.
- Hébergement statique sur GitHub Pages.
- Sauvegardes locales indépendantes du site web.

## 2. Technologies

| Technologie | Responsabilité |
|---|---|
| HTML5 | Structure des interfaces |
| CSS3 | Présentation et mise en page |
| JavaScript | Logique applicative |
| Phaser | Moteur graphique et interactions avec le monde |
| JSON | Stockage des données du jeu |
| Jekyll | Génération du site statique |
| Git | Gestion des versions |
| GitHub | Hébergement du code source |
| GitHub Pages | Publication du jeu |

## 3. Arborescence générale

```text
DrMaison/
├── _includes/
├── _layouts/
├── assets/
│   ├── audio/
│   ├── css/
│   ├── fonts/
│   ├── images/
│   ├── js/
│   ├── maps/
│   ├── vendor/
│   └── video/
├── data/
├── docs/
├── GDD/
├── tests/
├── tools/
├── .editorconfig
├── .gitignore
├── _config.yml
├── Gemfile
├── Gemfile.lock
├── index.html
└── README.md
```

Le dossier GDD est exclusivement local. Il est exclu du
versionnement Git et de la génération Jekyll.

## 4. Architecture de l'application

### 4.1. Application monopage

Le fichier index.html constitue le point d'entrée unique du jeu.

Les déplacements, changements de lieux, transitions entre chapitres
et ouvertures d'interfaces ne nécessitent pas le chargement d'une
nouvelle page HTML.

Cette architecture doit permettre de conserver :

- L'état de la partie.
- Les données chargées en mémoire.
- Les interfaces communes.
- La continuité sonore.
- Les autorisations d'accès aux sauvegardes pendant la session.

### 4.2. Structure HTML

```text
#game
├── #game-world
└── #game-ui
```

Le conteneur game-world accueille le canvas généré par Phaser.

Le conteneur game-ui accueille les interfaces HTML superposées
au monde graphique.

### 4.3. Répartition des responsabilités

Phaser prend principalement en charge :

- L'affichage du monde.
- Les personnages et leurs déplacements.
- Les interactions avec les éléments du décor.
- Les animations.
- Les activités nécessitant un environnement graphique interactif.

HTML et CSS prennent principalement en charge :

- Le HUD.
- Les menus.
- Le journal.
- L'inventaire.
- Les formulaires.
- Les documents consultables.
- Les fenêtres de dialogue.

JavaScript assure la coordination de ces différents éléments.

## 5. Organisation du code JavaScript

```text
assets/js/
├── main.js
├── config/
├── core/
├── scenes/
├── ui/
├── systems/
├── activities/
├── chapters/
│   ├── prologue/
│   ├── chapter01/
│   ├── chapter02/
│   ├── chapter03/
│   ├── chapter04/
│   ├── chapter05/
│   ├── chapter06/
│   ├── chapter07/
│   ├── chapter08/
│   └── epilogue/
└── utils/
```

| Élément | Responsabilité |
|---|---|
| main.js | Initialisation de l'application |
| config | Paramètres techniques |
| core | État global et coordination de l'application |
| scenes | Scènes graphiques Phaser |
| ui | Gestion des interfaces HTML |
| systems | Mécaniques communes du jeu |
| activities | Activités interactives réutilisables |
| chapters | Déroulement propre à chaque chapitre |
| utils | Fonctions utilitaires génériques |

Les mécaniques communes ne doivent pas être dupliquées dans
les différents chapitres.

Les scènes graphiques et les chapitres constituent deux notions
distinctes. Une scène peut être utilisée dans plusieurs chapitres,
et un chapitre peut mobiliser plusieurs scènes.

## 6. Organisation des données

```text
data/
├── encyclopedia/
├── references/
├── patients/
│   └── PAT001/
├── chapters/
├── documents/
├── world/
└── config/
```

| Dossier | Responsabilité |
|---|---|
| encyclopedia | Encyclopédie médicale fictive du jeu |
| references | Référentiels communs |
| patients | Données propres aux différents cas cliniques |
| chapters | Contenus narratifs et pédagogiques |
| documents | Documents consultables |
| world | Description du monde et des lieux |
| config | Paramètres fonctionnels du jeu |

Les classeurs de conception conservés dans GDD constituent
les sources de référence.

Les données destinées à l'exécution du jeu sont converties
en fichiers JSON par `tools/data/convert_data.py`, puis contrôlées
par `tools/validation/validate_data.py`.

Le [guide des données](../guides/donnees.md) décrit les sept exports,
leurs métadonnées, les commandes et les limites des contrôles.

Les données publiées avec le jeu sont accessibles depuis
le navigateur. Elles ne doivent contenir aucune information
personnelle ou confidentielle.

## 7. Organisation des ressources

```text
assets/
├── audio/
│   ├── music/
│   ├── ambience/
│   ├── sfx/
│   └── voices/
├── css/
├── fonts/
├── images/
│   ├── characters/
│   ├── portraits/
│   ├── tilesets/
│   ├── backgrounds/
│   ├── objects/
│   ├── items/
│   ├── ui/
│   ├── medical/
│   ├── documents/
│   ├── activities/
│   └── branding/
├── js/
├── maps/
├── vendor/
└── video/
```

Les bibliothèques externes sont conservées dans vendor.
Leurs versions et licences doivent être identifiables.

## 8. Organisation des composants HTML

```text
_layouts/
└── default.html

_includes/
├── head.html
├── scripts.html
├── game.html
├── screens/
├── ui/
├── dialogs/
└── activities/
```

Jekyll assemble les composants HTML lors de la génération
du site.

Les composants JavaScript assurent ensuite le fonctionnement
dynamique des interfaces dans le navigateur.

## 9. Chargement de l'application

L'ordre général d'initialisation est le suivant :

1. Chargement de la page HTML.
2. Chargement des feuilles de style.
3. Chargement de la bibliothèque Phaser.
4. Exécution du module main.js.
5. Création de l'instance Phaser.Game.
6. Initialisation de BootScene.
7. Démarrage des autres composants du jeu.

BootScene charge les cinq JSON du jeu via
`assets/js/core/DataLoader.js`. Après réussite complète, les données
sont disponibles dans le registre Phaser sous la clé `gameData`.
La scène affiche un message de réussite ou d'échec. Les fichiers de
tests ne sont pas chargés dans le navigateur.

Depuis D04.06, BootScene démarre MenuScene après chargement réussi.
Le menu HTML crée le groupe et attend la première sauvegarde vérifiée
avant de démarrer HospitalScene. Les autorisations sont demandées par
une action explicite du joueur ; aucun démarrage sans fichier confirmé.
Depuis D04.08, le menu peut aussi vérifier un fichier existant, présenter
son résumé puis demander confirmation et autorisation avant reprise,
sans réécriture à l'ouverture. Une partie terminée est orientée vers
ConsultationScene en lecture seule ; voir le [guide de chargement](../guides/chargement-partie.md).
HospitalScene héberge les deux pièces du prototype et utilise Arcade
Physics sans gravité. Elle est redémarrée lors d'un changement de pièce,
en conservant le registre des données du jeu.

InteractionSystem choisit les cibles à portée, indépendamment de Phaser.
DialoguePanel affiche une modale HTML native dans `#game-ui`.
HospitalScene suspend la physique et les commandes pendant le dialogue,
puis les rétablit après relâchement des touches. Les écouteurs HTML sont
retirés à l'arrêt de la scène.

Le [guide du prototype](../guides/prototype-exploration.md) décrit le
contrôle de ce socle. Le déroulement des chapitres reste à implémenter.

## 10. Configuration graphique initiale

| Paramètre | Valeur |
|---|---|
| Version de Phaser | 3.90.0 |
| Largeur logique | 1280 px |
| Hauteur logique | 720 px |
| Rapport largeur/hauteur | 16:9 |
| Moteur de rendu | Phaser.AUTO |
| Mode de redimensionnement | Phaser.Scale.FIT |
| Centrage | Phaser.Scale.CENTER_BOTH |
| Scène initiale | BootScene |

La résolution logique est indépendante de la résolution
physique de l'écran.

Ces paramètres constituent une configuration initiale
susceptible d'évoluer pendant la conception graphique.

## 11. Architecture des sauvegardes

Le système de sauvegarde prévu repose sur des fichiers locaux
portant l'extension .drmaison.

Le joueur sélectionnera un dossier accessible en écriture.

L'application devra pouvoir créer l'arborescence suivante :

```text
Dossier sélectionné/
└── Dr Maison/
    └── Sauvegardes/
        └── fichier.drmaison
```

La File System Access API sera utilisée pour accéder aux fichiers
avec l'autorisation de l'utilisateur.

Chrome et Edge constituent les navigateurs de référence
pour cette fonctionnalité.

La disponibilité des API devra être vérifiée avant toute
tentative d'accès au système de fichiers.

Les modalités de sérialisation, de restauration et de mise
à jour des sauvegardes seront définies ultérieurement.

## 12. Génération et déploiement

```text
Fichiers sources
       |
       v
     Jekyll
       |
       v
    Site statique
       |
       v
    Navigateur
```

En développement local, Jekyll génère le site dans _site
et le met à disposition sur un serveur HTTP local.

En production, GitHub Pages génère et publie le site
depuis la branche main du dépôt GitHub.

Les documents internes, outils de développement, tests
et fichiers de sauvegarde sont exclus de la génération.

## 13. Conventions de développement

- Identifiants du code en anglais.
- Commentaires et documentation en français.
- Interfaces destinées aux joueurs en français.
- Encodage UTF-8.
- Indentation de quatre espaces, sauf exceptions définies
  dans .editorconfig.
- Modules JavaScript ES natifs.
- Exports nommés privilégiés.
- Utilisation de const par défaut.
- Utilisation de let lorsque la réaffectation est nécessaire.
- Noms des classes en PascalCase.
- Noms des fonctions et variables en camelCase.
- Constantes globales en UPPER_SNAKE_CASE.
- Identifiants HTML et classes CSS en kebab-case.

## 14. État de l'architecture

À la clôture du chantier D01, les éléments suivants sont
opérationnels :

- Structure générale du projet.
- Génération locale avec Jekyll.
- Assemblage des composants HTML.
- Chargement des modules JavaScript.
- Initialisation de Phaser.
- Affichage de la scène BootScene.
- Publication sur GitHub Pages.

Les autres éléments décrits dans ce document constituent
l'architecture cible.

Ils seront implémentés progressivement lors des prochains
chantiers de développement.

À l'issue de D02.08, la conversion des trois classeurs, la validation
des sept JSON et le chargement des cinq fichiers du jeu sont également
opérationnels pour PAT001 v6. Les 17 verdicts sont vérifiés sur les
données ; les 20 parcours restent à exécuter dans le futur jeu.

À la clôture de D03, HospitalScene fournit un prototype local à deux
pièces : déplacements à quatre directions, collisions Arcade Physics,
porte automatique, interactions de proximité et dialogue HTML modal.
Les sept tests de logique complètent les essais locaux confirmés par
Guillaume. Le [bilan D03](../decisions/D03_exploration.md) précise les
limites ; progression, archives et sauvegarde restent à implémenter.

À la clôture de D04, GameState, progression technique, menus, sauvegarde
externe et reprise sont raccordés aux deux pièces. Le HUD, les aides,
le journal et l'inventaire donnent accès aux acquis ; une partie terminée
ouvre la consultation seule. Les versions et limites de ce socle sont
consignées dans le [bilan D04](../decisions/D04_cloture.md).
