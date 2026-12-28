
# Environnement de développement de Dr Maison

## 1. Environnement de référence

Versions utilisées à la clôture du chantier D01.

| Outil | Version |
|---|---|
| Système d'exploitation | Windows 11 |
| PyCharm | 2025.2.6 |
| Visual Studio Code | 1.151.1 |
| Git | 2.49.0.windows.1 |
| Ruby | 3.3.12 |
| RubyGems | 3.5.22 |
| Bundler | 4.0.21 |
| Jekyll | 3.10.0 |
| Python | 3.13.1 |
| Phaser | 3.90.0 |

Node.js et npm ne sont pas nécessaires à ce stade.

Depuis D03, Node.js peut être utilisé pour les tests facultatifs de
logique décrits dans le [guide du prototype](prototype-exploration.md).
Aucun paquet npm n'est requis ; le jeu et Jekyll fonctionnent sans Node.

Les versions indiquées constituent l'environnement de
référence et ne correspondent pas nécessairement aux
versions minimales requises.

## 2. Adresses du projet

| Ressource | Adresse |
|---|---|
| Dépôt GitHub | https://github.com/Lasius37/DrMaison |
| Site public | https://lasius37.github.io/DrMaison/ |
| Serveur local | http://127.0.0.1:4000/DrMaison/ |

## 3. Installation sur un nouvel ordinateur

### 3.1. Prérequis

Installer les outils suivants :

- Git.
- Ruby et RubyGems.
- Bundler.
- Un environnement de développement adapté.

Python est nécessaire pour les outils de conversion et de validation
des données du chantier D02. Il n'est pas requis dans le navigateur.
L'installation de l'environnement virtuel et les commandes sont décrites
dans le [guide des données](donnees.md).

### 3.2. Récupération du dépôt

Depuis le dossier destiné à accueillir le projet :

```powershell
git clone https://github.com/Lasius37/DrMaison.git
cd DrMaison
```

Le clonage HTTPS permet de récupérer le dépôt public.

Pour publier des modifications, configurer une méthode
d'authentification GitHub autorisée.

### 3.3. Installation des dépendances Ruby

```powershell
bundle install
```

Vérifier la version de Jekyll :

```powershell
bundle exec jekyll --version
```

Résultat attendu :

```text
jekyll 3.10.0
```

La bibliothèque Phaser est déjà présente dans le dépôt.
Aucune installation JavaScript supplémentaire n'est requise.

### 3.4. Documents internes

Le dossier GDD n'est pas récupéré lors du clonage.

Il doit être restauré séparément depuis une sauvegarde
autorisée des documents de conception.

Les configurations locales des IDE et les environnements
virtuels doivent également être recréés si nécessaire.

## 4. Vérification des outils

```powershell
git --version
ruby --version
gem --version
bundle --version
bundle exec jekyll --version
python --version
```

Ces commandes permettent de contrôler l'environnement
et de faciliter le diagnostic d'un problème.

## 5. Utilisation de Jekyll

### 5.1. Démarrage du serveur local

Depuis la racine du projet :

```powershell
bundle exec jekyll serve --livereload
```

Adresse locale :

http://127.0.0.1:4000/DrMaison/

LiveReload permet de recharger automatiquement la page
après modification des fichiers concernés.

### 5.2. Arrêt du serveur

Dans le terminal exécutant Jekyll :

```text
Ctrl + C
```

### 5.3. Nettoyage des fichiers générés

```powershell
bundle exec jekyll clean
```

### 5.4. Génération sans serveur

```powershell
bundle exec jekyll build
```

Le site généré est disponible dans le dossier _site.

Ce dossier ne doit pas être modifié manuellement.
Son contenu est régénéré à partir des fichiers sources.

### 5.5. Reconstruction complète

```powershell
bundle exec jekyll clean
bundle exec jekyll build
```

Cette procédure permet notamment de vérifier les exclusions
et de résoudre certains problèmes de génération.

### 5.6. Configuration de l'adresse

Les paramètres suivants sont définis dans _config.yml :

```yaml
url: "https://lasius37.github.io"
baseurl: "/DrMaison"
host: 127.0.0.1
port: 4000
destination: _site
```

Les chemins vers les ressources HTML doivent utiliser
le filtre Liquid relative_url lorsque cela est pertinent.

Les imports entre modules JavaScript utilisent des chemins
relatifs au fichier contenant l'import.

## 6. Configuration de PyCharm

Ouvrir le dossier racine DrMaison comme projet.

Créer une configuration d'exécution permettant de lancer
la commande suivante :

```powershell
bundle exec jekyll serve --livereload
```

Le répertoire de travail doit correspondre à la racine
du projet.

La configuration d'exécution est locale et n'est pas
versionnée.

En cas de déplacement ou de renommage du projet,
vérifier les chemins absolus éventuellement utilisés.

## 7. Configuration de Visual Studio Code

Ouvrir le dossier racine DrMaison.

Les conventions de mise en forme sont définies dans
le fichier .editorconfig.

Aucune extension spécifique n'est obligatoire à ce stade.

Le terminal intégré peut être utilisé pour lancer Jekyll
et exécuter les commandes Git.

## 8. Gestion des versions avec Git

### 8.1. Vérification de l'état du projet

```powershell
git status
git remote -v
git branch -vv
```

### 8.2. Récupération des modifications distantes

```powershell
git fetch origin
git status
```

Si aucune modification locale ne risque d'entrer en conflit :

```powershell
git pull --ff-only
```

### 8.3. Enregistrement des modifications

Vérifier les fichiers modifiés :

```powershell
git status --short
git diff
```

Ajouter les fichiers concernés :

```powershell
git add chemin/du/fichier
```

Vérifier le contenu du prochain commit :

```powershell
git diff --cached
```

Créer le commit :

```powershell
git commit -m "Description de la modification"
```

### 8.4. Publication

```powershell
git push
```

Vérifier ensuite :

```powershell
git status
```

La branche principale doit être synchronisée avec
origin/main.

### 8.5. Conventions de commit

Les messages de commit sont rédigés en français.

Ils doivent décrire une modification identifiable.

Exemples :

- Initialisation de Phaser
- Ajout de la documentation technique
- Correction du chargement des ressources
- Création du modèle de données

Privilégier des commits cohérents et de taille raisonnable.

## 9. Publication sur GitHub Pages

La publication est configurée depuis les paramètres
GitHub Pages du dépôt.

| Paramètre | Valeur |
|---|---|
| Source | Deploy from a branch |
| Branche | main |
| Dossier | / (root) |

Chaque publication de modifications pertinentes sur main
peut déclencher une nouvelle génération du site.

Suivre la génération dans l'onglet Actions :

https://github.com/Lasius37/DrMaison/actions

Une fois le déploiement terminé, vérifier le site public :

https://lasius37.github.io/DrMaison/

L'environnement Jekyll utilisé par GitHub Pages peut
différer de l'environnement local.

## 10. Vérifications après modification

### 10.1. Console du navigateur

Ouvrir les outils de développement avec F12.

Vérifier :

- L'absence d'erreur JavaScript bloquante.
- Le chargement de Phaser.
- L'initialisation des scènes.
- Les messages de diagnostic utiles.

### 10.2. Chargement des ressources

Dans l'onglet Réseau, vérifier les réponses HTTP.

| Statut | Signification |
|---|---|
| 200 | Ressource chargée |
| 304 | Ressource en cache toujours valide |
| 404 | Ressource introuvable |
| 500 | Erreur interne du serveur |
| 101 | Changement de protocole, notamment LiveReload |

Le statut 101 est normal pour la connexion WebSocket
de LiveReload en développement local.

### 10.3. Vérification de Phaser

Dans la console :

```javascript
Phaser.VERSION
```

Résultat attendu :

```text
"3.90.0"
```

### 10.4. Vérification du contexte sécurisé

```javascript
window.isSecureContext
```

Résultat attendu :

```text
true
```

### 10.5. Vérification des API de sauvegarde

```javascript
typeof window.showDirectoryPicker
typeof window.showOpenFilePicker
typeof window.showSaveFilePicker
```

Résultats attendus dans les navigateurs de référence :

```text
"function"
"function"
"function"
```

Un résultat undefined indique que la fonctionnalité
n'est pas disponible dans le contexte testé.

La présence de ces fonctions ne garantit pas que
les autorisations d'écriture seront accordées.

## 11. Vérification des exclusions

Après génération locale, contrôler la présence des
ressources indispensables :

```powershell
Test-Path _site/index.html
Test-Path _site/assets/vendor/phaser/phaser.js
Test-Path _site/assets/js/main.js
```

Résultats attendus : True.

Contrôler l'absence des documents internes :

```powershell
Test-Path _site/GDD
Test-Path _site/docs
Test-Path _site/tools
Test-Path _site/tests
Test-Path _site/Gemfile
Test-Path _site/Gemfile.lock
```

Résultats attendus : False.

Vérifier également l'absence de fichiers de sauvegarde
et de fichiers .gitkeep :

```powershell
Get-ChildItem _site -Recurse -Force -File |
    Where-Object {
        $_.Extension -eq ".drmaison" -or
        $_.Name -eq ".gitkeep"
    }
```

Résultat attendu : aucun fichier.

## 12. Gestion des fichiers non versionnés

Les fichiers suivants ne doivent pas être publiés :

- Documents internes du dossier GDD.
- Configurations locales des IDE.
- Environnements virtuels Python.
- Dépendances JavaScript installées dans node_modules.
- Fichiers générés par Jekyll.
- Fichiers temporaires.
- Sauvegardes des joueurs.

Le fichier .gitignore contrôle les exclusions Git.

Le fichier _config.yml contrôle les exclusions Jekyll.

Ces deux mécanismes sont indépendants.

Un fichier déjà suivi par Git n'est pas automatiquement
retiré du versionnement après son ajout dans .gitignore.

Les dossiers vides peuvent contenir un fichier .gitkeep
pour être conservés dans le dépôt.

Supprimer ce fichier lorsque le dossier contient d'autres
fichiers versionnés.

## 13. Diagnostic des problèmes courants

### 13.1. Le serveur Jekyll ne démarre pas

Vérifier :

- Le répertoire de travail.
- L'installation de Ruby et Bundler.
- Les dépendances du Gemfile.
- La disponibilité du port 4000.

### 13.2. Les ressources renvoient une erreur 404

Vérifier :

- Le nom exact du fichier.
- Les majuscules et minuscules.
- Le chemin relatif.
- Le paramètre baseurl.
- Les exclusions Jekyll.
- La présence du fichier dans le dépôt GitHub.

GitHub Pages est sensible à la casse des chemins.

### 13.3. Le site local fonctionne mais pas le site public

Vérifier :

- La publication du dernier commit.
- Le résultat du workflow GitHub Pages.
- Les journaux de génération.
- Les différences entre les environnements Jekyll.
- Les chemins absolus et relatifs.
- Le cache du navigateur.

### 13.4. Phaser n'est pas disponible

Vérifier :

- La présence de phaser.js.
- Le chargement du script dans scripts.html.
- L'ordre de chargement des scripts.
- Les erreurs dans la console du navigateur.

### 13.5. Le dossier du projet ne peut pas être renommé

Arrêter le serveur Jekyll et fermer les applications
utilisant le dossier.

Si nécessaire, utiliser le Moniteur de ressources Windows
pour identifier le processus qui verrouille le dossier.

### 13.6. Les API de sauvegarde sont indisponibles

Vérifier :

- Le navigateur utilisé.
- Le contexte sécurisé.
- La disponibilité des API.
- Les restrictions administratives du navigateur.

Chrome et Edge constituent les navigateurs de référence.

## 14. Maintenance des dépendances

Ne pas mettre à jour automatiquement les dépendances
sans besoin identifié.

Avant toute mise à jour importante :

1. Vérifier les changements apportés.
2. Enregistrer l'état fonctionnel du projet.
3. Effectuer la mise à jour.
4. Tester le fonctionnement local.
5. Tester le fonctionnement sur GitHub Pages.
6. Actualiser la documentation des versions.

Les bibliothèques externes doivent être accompagnées
de leurs notices de licence.

## 15. Routine de développement

Au début d'une séance :

1. Ouvrir le projet.
2. Vérifier l'état Git.
3. Récupérer les éventuelles modifications distantes.
4. Démarrer Jekyll.

Pendant la séance :

1. Modifier progressivement les fichiers.
2. Tester chaque fonctionnalité.
3. Consulter régulièrement la console.
4. Documenter les décisions structurantes.

En fin de séance :

1. Vérifier le fonctionnement local.
2. Vérifier les fichiers modifiés.
3. Créer un commit cohérent.
4. Publier les modifications.
5. Vérifier le déploiement si nécessaire.
6. Sauvegarder séparément les documents internes modifiés.
