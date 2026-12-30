
# Dr Maison

Serious game pédagogique de sciences de la vie et de la Terre (SVT),
destiné aux élèves de troisième.

## Présentation

Dr Maison propose une enquête médicale fictive dans laquelle les
joueurs incarnent une équipe d'internes chargée de résoudre un cas
clinique.

Le jeu associe exploration, analyse de documents scientifiques,
raisonnement, simulations et activités pédagogiques.

## Accès au jeu

https://lasius37.github.io/DrMaison/

## État du projet

Projet en cours de développement.

Version actuelle : 0.3.0 — prototype C1 en construction.

Le chantier D02 de structuration et d'intégration des données est
clôturé techniquement : conversion, validation et chargement de PAT001 v6.
Le chantier D03 est également clôturé techniquement : prototype local
à deux pièces, déplacements, collisions, interactions et dialogue HTML.
Les chapitres et le parcours jouable complet restent à développer.
Le chantier D04 est clôturé techniquement : progression, sauvegarde externe,
reprise, interfaces communes et archives consultables après la fin.
La recette sur les postes et supports du collège reste à réaliser.
Le chantier D05 raccorde progressivement l'investigation C1 : menu,
socle clinique et lieux sont disponibles ; les interfaces cliniques
restent en construction. Les sauvegardes d'essai 0.1.0 et 0.2.0 sont
incompatibles avec 0.3.0 ; commencer une nouvelle partie.

## Technologies

- HTML5
- CSS3
- JavaScript (modules ES)
- Phaser 3.90.0
- Jekyll 3.10.0
- Git et GitHub
- GitHub Pages

## Organisation du projet

| Dossier | Contenu |
|---|---|
| `assets/` | Ressources graphiques, sonores et code source |
| `data/` | Données exploitées par le jeu |
| `_includes/` | Composants HTML réutilisables |
| `_layouts/` | Gabarits Jekyll |
| `docs/` | Documentation technique |
| `tools/` | Outils de développement et de validation |
| `tests/` | Tests du projet |

## Développement local

Installer les dépendances Ruby :

```powershell
bundle install
```

Démarrer le serveur local :

```powershell
bundle exec jekyll serve --livereload
```

Accéder au jeu :

http://127.0.0.1:4000/DrMaison/

## Documentation technique

- [Architecture du projet](docs/architecture/architecture.md)
- [Décisions techniques initiales](docs/decisions/D01_initialisation.md)
- [Bilan du chantier D02 — Données](docs/decisions/D02_donnees.md)
- [Bilan du chantier D03 — Prototype d'exploration](docs/decisions/D03_exploration.md)
- [Cadrage du chantier D04 — Progression et reprise](docs/decisions/D04_progression_reprise.md)
- [Vérifications du socle D04](docs/decisions/D04_verifications.md)
- [Clôture technique du chantier D04](docs/decisions/D04_cloture.md)
- [Cadrage du chantier D05 — Investigation C1](docs/decisions/D05_investigation_C1.md)
- [Contrat du scénario C1](docs/architecture/contrat-c1.md)
- [Lieux et accès C1](docs/guides/lieux-c1.md)
- [État de partie et versions](docs/architecture/etat-partie.md)
- [Format et protection des sauvegardes](docs/architecture/format-sauvegarde.md)
- [Gestionnaire de sauvegarde](docs/architecture/gestion-sauvegarde.md)
- [Menu et création d'une partie](docs/guides/creation-partie.md)
- [Confirmation du patient et renommage](docs/guides/confirmation-patient.md)
- [Chargement et reprise d'une partie](docs/guides/chargement-partie.md)
- [Scénario technique de progression](docs/architecture/progression-technique.md)
- [HUD et interfaces communes](docs/guides/interfaces-communes.md)
- [Lecteur, inventaire et journal](docs/guides/archives-ressources.md)
- [Consultation après la fin technique](docs/guides/consultation-fin.md)
- [Environnement de développement](docs/guides/environnement.md)
- [Conversion, validation et chargement des données](docs/guides/donnees.md)
- [Commandes et vérification du prototype d'exploration](docs/guides/prototype-exploration.md)
- [Essai de sauvegarde externe D04.01](docs/guides/essai-sauvegarde.md)

## Compatibilité

Le moteur graphique est compatible avec Chrome, Edge et Firefox.

Chrome et Edge sont les navigateurs ciblés pour le futur système
de sauvegarde utilisant la File System Access API.

## Avertissement

Les situations médicales proposées sont fictives et conçues à des
fins exclusivement pédagogiques. Le jeu ne constitue pas un outil
de diagnostic ou de conseil médical.
