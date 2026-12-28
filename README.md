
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

Version actuelle : 0.1.0.

Le chantier D02 de structuration et d'intégration des données est
clôturé techniquement : conversion, validation et chargement de PAT001 v6.
Les chapitres et le parcours jouable complet restent à développer.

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
- [Cadrage du chantier D03 — Prototype d'exploration](docs/decisions/D03_exploration.md)
- [Environnement de développement](docs/guides/environnement.md)
- [Conversion, validation et chargement des données](docs/guides/donnees.md)

## Compatibilité

Le moteur graphique est compatible avec Chrome, Edge et Firefox.

Chrome et Edge sont les navigateurs ciblés pour le futur système
de sauvegarde utilisant la File System Access API.

## Avertissement

Les situations médicales proposées sont fictives et conçues à des
fins exclusivement pédagogiques. Le jeu ne constitue pas un outil
de diagnostic ou de conseil médical.
