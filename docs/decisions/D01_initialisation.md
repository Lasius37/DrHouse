
# D01 — Structure et initialisation du projet

## 1. Identification du chantier

- Projet : Dr Maison
- Référence : D01
- Intitulé : Structure et initialisation du projet
- Date de clôture prévue : 27 décembre 2026
- Version de l'application : 0.1.0

## 2. Objectifs

Le chantier D01 a pour objectif de mettre en place un
environnement de développement fonctionnel et reproductible.

Il ne comprend pas l'implémentation des mécaniques du jeu,
des données médicales, des interfaces définitives ou des
activités pédagogiques.

## 3. Registre des décisions

### D01.01 — Environnement de développement

Décisions retenues :

- Développement sous Windows 11.
- Utilisation de PyCharm et de Visual Studio Code.
- Conservation de l'environnement Ruby existant.
- Conservation de Jekyll 3.10.0.
- Report de l'installation de Node.js et npm.
- Utilisation possible de Python pour les outils de traitement
  et de validation des données.

Justification :

L'environnement existant est fonctionnel. L'installation
de nouveaux outils doit répondre à un besoin identifié.

### D01.02 — Technologies

Décisions retenues :

- HTML5, CSS3 et JavaScript.
- Modules JavaScript ES natifs.
- Phaser 3.90.0.
- Jekyll pour la génération du site.
- JSON pour les données exploitées par le jeu.
- Bibliothèque Phaser installée localement.
- Utilisation de la version non minifiée de Phaser.
- Absence de framework JavaScript supplémentaire.
- Absence de système de bundling à ce stade.

Justification :

Limiter les dépendances, faciliter l'apprentissage du code,
maîtriser les versions et éviter les téléchargements de
bibliothèques depuis des CDN pendant les séances.

### D01.03 — Arborescence

Décisions retenues :

- Application monopage.
- Séparation des données, du code et des ressources.
- Organisation hybride du JavaScript par responsabilités
  techniques et par chapitres.
- Création d'un répertoire par chapitre.
- Création progressive des fichiers selon les besoins.
- Utilisation de fichiers .gitkeep dans les dossiers vides.
- Suppression des .gitkeep lorsque les dossiers contiennent
  des fichiers versionnés.

Justification :

Permettre une évolution progressive du projet sans multiplier
les fichiers inutilisés ni dupliquer les mécaniques communes.

L'arborescence détaillée est décrite dans architecture.md.

### D01.04 — Gestion des versions

Décisions retenues :

- Dépôt GitHub public.
- Branche principale main.
- Authentification SSH.
- Exclusion du dossier GDD du versionnement.
- Exclusion des configurations locales des IDE.
- Exclusion des environnements virtuels.
- Exclusion des fichiers générés.
- Exclusion des sauvegardes des joueurs.

Actions réalisées :

- Sauvegarde préalable du dépôt et des documents internes.
- Réinitialisation de l'historique Git publié.
- Création d'un nouveau commit initial.
- Vérification de la synchronisation locale et distante.

Justification :

Séparer le code source public des documents internes de
conception et des fichiers propres à chaque utilisateur.

La réinitialisation de l'historique ne garantit pas
l'effacement de toutes les anciennes copies éventuellement
conservées par des services externes.

### D01.05 — Configuration de Jekyll

Décisions retenues :

- Jekyll 3.10.0.
- Gestion des dépendances Ruby avec Bundler.
- Conservation du fichier Gemfile.lock.
- Utilisation de WEBrick.
- Serveur local sur le port 4000.
- Génération dans le dossier _site.
- Activation de LiveReload en développement.
- Exclusion des documents internes, outils et tests.

Justification :

Disposer d'un environnement local simple et reproductible,
compatible avec une publication statique.

### D01.06 — Premier site local

Actions réalisées :

- Création du fichier index.html.
- Configuration du serveur Jekyll.
- Vérification de la génération du site.
- Vérification du rechargement automatique.
- Vérification des exclusions.

Résultat : validé.

### D01.07 — Gabarits et composants HTML

Décisions retenues :

- Un gabarit principal default.html.
- Centralisation des métadonnées dans head.html.
- Centralisation des scripts dans scripts.html.
- Structure principale du jeu dans game.html.
- Chargement des scripts depuis la balise head.
- Utilisation de defer pour les scripts classiques concernés.
- Utilisation de type="module" pour le code applicatif.
- Utilisation du filtre Liquid relative_url.

Justification :

Éviter la duplication du HTML et garantir la compatibilité
des chemins avec le serveur local et GitHub Pages.

### D01.08 — Modules JavaScript et conventions

Décisions retenues :

- Identifiants du code en anglais.
- Commentaires et documentation en français.
- Interfaces des joueurs en français.
- Classes en PascalCase.
- Fonctions et variables en camelCase.
- Constantes globales en UPPER_SNAKE_CASE.
- Fichiers de classes en PascalCase.
- Autres fichiers JavaScript en camelCase.
- Dossiers, classes CSS et identifiants HTML en kebab-case.
- Indentation de quatre espaces par défaut.
- Utilisation des guillemets doubles en JavaScript.
- Utilisation des points-virgules.
- Utilisation privilégiée des exports nommés.
- Création d'un fichier .editorconfig.
- Création d'un fichier .gitattributes pour normaliser les fins de ligne au format LF, sauf exception.

Actions réalisées :

- Création de main.js.
- Création de appConfig.js.
- Vérification des imports et exports.

Résultat : validé.

### D01.09 — Installation de Phaser

Décisions retenues :

- Version 3.90.0.
- Installation dans assets/vendor/phaser/.
- Conservation du fichier de licence.
- Mise à jour uniquement après décision explicite et tests.

Actions réalisées :

- Installation de la bibliothèque.
- Intégration dans scripts.html.
- Vérification de Phaser.VERSION.

Résultat : validé.

### D01.10 — Première scène Phaser

Actions réalisées :

- Création de phaserConfig.js.
- Création de BootScene.js.
- Initialisation de Phaser depuis main.js.
- Vérification du cycle de vie d'une scène.
- Affichage du premier texte.
- Vérification du redimensionnement.
- Installation d'un favicon SVG.

Configuration graphique initiale :

- Résolution logique : 1280 × 720.
- Rapport largeur/hauteur : 16:9.
- Rendu : Phaser.AUTO.
- Redimensionnement : Phaser.Scale.FIT.
- Centrage : Phaser.Scale.CENTER_BOTH.

Le favicon utilise une icône issue de Bootstrap Icons.
La notice de licence correspondante doit être conservée.

La configuration graphique reste provisoire.

Résultat : validé.

### D01.11 — Vérifications locales

Contrôles réalisés :

- Génération complète du site.
- Présence des ressources nécessaires.
- Exclusion des fichiers internes.
- Chargement des modules JavaScript.
- Initialisation du moteur graphique.
- Affichage du texte et du favicon.
- Redimensionnement de la fenêtre.
- Absence d'erreur bloquante.
- Vérification sous Chrome, Edge et Firefox.
- Disponibilité du contexte sécurisé.
- Détection des API de sauvegarde.

Décisions relatives aux sauvegardes :

- Chrome et Edge comme navigateurs de référence.
- Détection préalable des fonctionnalités disponibles.
- Message d'incompatibilité si nécessaire.
- Report d'un éventuel système alternatif de sauvegarde.

Résultat : validé pour le périmètre du chantier D01.

### D01.12 — Publication sur GitHub Pages

Actions réalisées :

- Renommage du projet DrHouse en DrMaison.
- Renommage du dépôt GitHub.
- Renommage du dossier local.
- Actualisation du remote Git.
- Modification de baseurl dans _config.yml.
- Vérification de la connexion SSH.
- Publication des modifications.
- Activation de GitHub Pages.
- Déploiement depuis la branche main et la racine du dépôt.
- Vérification du site public.

Adresses retenues :

- Dépôt : https://github.com/Lasius37/DrMaison
- Site public : https://lasius37.github.io/DrMaison/
- Site local : http://127.0.0.1:4000/DrMaison/

Résultat : validé.

### D01.13 — Documentation

Documents prévus :

- README.md
- docs/architecture/architecture.md
- docs/decisions/D01_initialisation.md
- docs/guides/environnement.md

Objectifs :

- Conserver les décisions techniques.
- Documenter l'environnement de développement.
- Décrire l'architecture existante et cible.
- Faciliter la reprise du projet lors des prochains chantiers.

La validation définitive de D01 intervient après publication
de ces documents.

## 4. Résultats des tests

### 4.1. Tests locaux

| Contrôle | Chrome | Edge | Firefox |
|---|---|---|---|
| Affichage de Phaser | OK | OK | OK |
| Affichage du texte | OK | OK | OK |
| Affichage du favicon | OK | OK | OK |
| Redimensionnement | OK | OK | OK |
| Absence d'erreur bloquante | OK | OK | OK |

### 4.2. Tests du site public

| Contrôle | Résultat |
|---|---|
| Génération GitHub Pages | OK |
| Accès au site | OK |
| Chargement des ressources testées | HTTP 200 |
| Accès à GDD/ | HTTP 404 |
| Accès à docs/ | HTTP 404 |
| Accès à Gemfile | HTTP 404 |

Les réponses HTTP 404 concernent les adresses testées.
Elles ne constituent pas un audit exhaustif de confidentialité.

### 4.3. Disponibilité des API sur le site public

| Fonctionnalité | Chrome | Firefox |
|---|---|---|
| isSecureContext | true | true |
| showDirectoryPicker | function | undefined |
| showOpenFilePicker | function | undefined |
| showSaveFilePicker | function | undefined |

La disponibilité des API a également été contrôlée localement
sous Edge.

Ces tests ne valident pas encore l'écriture effective des
fichiers de sauvegarde.

## 5. Limites et points de vigilance

### 5.1. Sauvegardes

- Vérifier la création effective des fichiers .drmaison.
- Vérifier les autorisations du navigateur.
- Vérifier les restrictions informatiques du collège.
- Vérifier la compatibilité avec les dossiers réseau.
- Vérifier la reprise d'une partie entre deux séances.

Les élèves disposent de droits d'écriture dans certains
dossiers. La compatibilité de ces dossiers avec le navigateur
reste à vérifier.

### 5.2. Confidentialité

- Le dépôt GitHub est public.
- Les données JSON publiées seront consultables.
- La documentation technique versionnée sera consultable.
- Les sauvegardes des joueurs ne doivent pas être publiées.
- Les documents internes doivent rester exclus du dépôt.
- Les documents exclus de Git nécessitent une sauvegarde
  indépendante.

### 5.3. Dépendances

- Node.js et npm ne sont pas installés à ce stade.
- Les versions existantes de Ruby et Jekyll sont conservées.
- GitHub Pages utilise son propre environnement de génération.
- Les mises à jour devront être accompagnées de tests.

### 5.4. Licences

- Conserver la licence de Phaser.
- Ajouter la notice de licence de Bootstrap Icons.
- Vérifier les droits d'utilisation des futures ressources.
- Définir ultérieurement la licence générale du projet.

### 5.5. Avertissements techniques

Des avertissements non bloquants ont été observés concernant :

- Le déclenchement automatique de l'AudioContext.
- Certaines opérations WebGL.
- Certaines évolutions futures des dépendances Ruby.

Ils ne compromettent pas le fonctionnement actuel du prototype.

Ils seront réexaminés lors de l'intégration du son et des
fonctionnalités graphiques avancées.

## 6. Décisions reportées

Les éléments suivants seront étudiés dans les prochains
chantiers :

- Structure détaillée des données JSON.
- Architecture interne du moteur applicatif.
- Gestion de l'état global.
- Communication entre les composants.
- Gestion des événements.
- Outils de tests automatisés.
- Installation éventuelle de Node.js et npm.
- Gestion des cartes et des déplacements.
- Résolution graphique définitive.
- Gestion du plein écran.
- Structure des fichiers de sauvegarde.
- Gestion des autorisations de fichiers.
- Licence générale du projet.

## 7. Critères de clôture

- [x] Environnement de développement fonctionnel.
- [x] Arborescence générale créée.
- [x] Dépôt Git configuré.
- [x] Jekyll opérationnel.
- [x] Composants HTML initialisés.
- [x] Modules JavaScript opérationnels.
- [x] Phaser installé.
- [x] Première scène graphique fonctionnelle.
- [x] Tests locaux réalisés.
- [x] Site public accessible.
- [x] Tests du déploiement réalisés.
- [x] Documentation technique finalisée.
- [x] Documentation technique publiée.

## 8. Chantier suivant

D02 — Structuration et intégration des données.

Le chantier D02 portera sur la conversion, l'organisation
et la validation des données nécessaires au fonctionnement
du jeu.

La priorité reste l'intégration du cas PAT001, de niveau
intermédiaire, avant la création de nouveaux cas cliniques.
