# Données de Dr Maison

## 1. Chaîne de traitement

Les classeurs Excel de `GDD/` sont les sources de référence. Le
convertisseur Python produit sept fichiers JSON ; le validateur les
contrôle ; le navigateur charge les cinq fichiers nécessaires au jeu.
Python et les classeurs ne sont pas nécessaires à l'exécution du site.

Toutes les commandes ci-dessous s'exécutent depuis la racine du projet,
dans PowerShell. Les outils Python utilisent explicitement `.venv` :
il n'est pas nécessaire d'activer cet environnement.

## 2. Installation des outils Python

Sur un nouvel environnement :

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r tools/requirements.txt
```

Dans PyCharm, sélectionner `.venv/Scripts/python.exe` comme interpréteur
du projet. Les dépendances fixées dans `tools/requirements.txt` sont
`openpyxl==3.1.5` et sa dépendance `et_xmlfile==2.0.0`.

Restaurer séparément les trois sources locales autorisées :

- `GDD/Dr_Maison_Encyclopedie.xlsx` ;
- `GDD/Dr_Maison_Referentiels_medicaux.xlsx` ;
- `GDD/Dr_Maison_Patient_001.xlsx` (PAT001 v6).

`GDD/` est exclu de Git et de la génération Jekyll. Le validateur peut
contrôler les JSON sans ces classeurs ; le convertisseur en a besoin.

## 3. Fichiers produits et modèle logique

| Fichier | Contenu |
|---|---|
| `data/encyclopedia/catalog.json` | Maladies, espèces documentaires, manifestations, examens, sources et relations |
| `data/references/catalog.json` | Prélèvements, analyses, manifestations complémentaires, couverture documentaire, réactifs, traitements et libellés |
| `data/references/simulation.json` | Variantes fictives, signatures, niveaux de traitement, substitutions et bilans |
| `data/patients/PAT001/case.json` | Profil, manifestations, interrogatoire, indices, incompatibilités connues et aides |
| `data/patients/PAT001/internal.json` | Paramètres internes, hypothèses, annotations, résultats C5 et associations documentaires |
| `tests/fixtures/PAT001/verdicts.json` | 17 cas de verdict avec entrées et résultats attendus |
| `tests/fixtures/PAT001/paths.json` | 20 spécifications de parcours |

Les entités sont généralement des objets indexés par leur identifiant
documentaire. Les relations sont conservées sous forme de listes ou de
références d'identifiants : elles ne sont pas remplacées par des textes
dupliqués. Les examens documentaires `EXA` restent distincts des analyses
jouables `ANA`.

Chaque fichier possède `metadata.schemaVersion`, actuellement `"1.0"`,
et `metadata.sourceFiles`, avec le nom et l'empreinte SHA256 du classeur
source. Les quatre fichiers propres à PAT001 comportent aussi
`patientId: "PAT001"` et `patientVersion: 6` dans leurs métadonnées.

Le convertisseur exclut les formules Excel ainsi que les données
éditoriales et de présentation. Il normalise notamment les références
bibliographiques et les booléens. Les JSON sont encodés en UTF-8,
indentés de deux espaces et sérialisés avec des clés triées.

Les réactifs `EXP001` à `EXP006` et les traitements `TRT001` à `TRT006`
sont génériques et fictifs. Leurs signatures et niveaux sont des
conventions ludiques, sans correspondance biologique ou thérapeutique
réelle à déduire. Les anciennes mentions médicales des GDD ne doivent
pas réintroduire une telle correspondance dans les exports.

## 4. Conversion

Préparer les sept exports en mémoire, sans écrire :

```powershell
.\.venv\Scripts\python.exe -B -X utf8 tools/data/convert_data.py --dry-run
```

Après vérification, créer ou remplacer les sept JSON :

```powershell
.\.venv\Scripts\python.exe -B -X utf8 tools/data/convert_data.py --write
```

Un mode est obligatoire ; `--dry-run` et `--write` sont incompatibles.
`--write` remplace les exports existants. Corriger les sources et les
règles de conversion plutôt que modifier manuellement les JSON générés.
`-B` évite la création de caches Python ; `-X utf8` fixe l'encodage des
sorties du terminal.

## 5. Validation

Après chaque conversion :

```powershell
.\.venv\Scripts\python.exe -B -X utf8 tools/validation/validate_data.py
```

Le validateur ne modifie aucun fichier. Il vérifie notamment :

- la lecture JSON stricte, les champs, les types, les identifiants,
  les métadonnées et les empreintes déclarées ;
- les références entre collections et les relations documentaires ;
- les 192 variantes fictives et leur couverture complète par les
  six réactifs et les six traitements ;
- les paramètres de PAT001 v6 et ses 140 couples analyse–prélèvement C5 ;
- les 17 verdicts attendus et la structure des 20 parcours.

Le code de sortie est `0` en cas de réussite et `1` en cas d'erreur.
Le succès attendu indique sept fichiers validés, 17/17 verdicts vérifiés
sur les données et 20 spécifications de parcours contrôlées.

L'avertissement relatif à `paths.json /tests/P20/rationale` signale une
mention historique : les profils S1 sont désormais disponibles. Il
ne bloque pas la validation et ne signifie pas que le parcours a été
exécuté dans le jeu.

Les empreintes attendues sont fixées dans le validateur. Il contrôle
les empreintes déclarées par les JSON, sans recalculer celles des
classeurs locaux. Une concordance exacte entre sources et exports se
vérifie en reconvertissant les sources puis en comparant les résultats.
Une évolution intentionnelle des sources nécessite de revoir les
attentes du validateur ; remplacer seulement l'empreinte ne suffit pas
à valider le nouveau contenu.

## 6. Chargement dans le navigateur

`assets/js/core/DataLoader.js` exporte :

- `loadJson(relativePath)` : chargement HTTP, lecture JSON, contrôle de
  l'objet racine et de `schemaVersion` ;
- `loadGameData()` : chargement parallèle des cinq fichiers du jeu et
  contrôle de PAT001 v6 pour les deux fichiers du cas.

Le chemin de `data/` est calculé par rapport à `import.meta.url`.
Il conserve le préfixe du site, notamment `/DrMaison/`, sans adresse
de serveur inscrite dans le code. Les deux fichiers de tests ne sont
pas chargés par le jeu.

`assets/js/scenes/BootScene.js` affiche la progression puis stocke
l'ensemble des données dans le registre Phaser sous la clé `gameData`,
uniquement après un chargement complet réussi. Depuis une scène Phaser :

```javascript
const data = this.registry.get("gameData");
const patient = data.patientCase;
```

Les cinq propriétés sont `encyclopedia`, `references`, `simulation`,
`patientCase` et `patientInternal`. Attendre la fin de l'initialisation
avant de les utiliser. Depuis D04.06, BootScene démarre MenuScene après
chargement réussi ; HospitalScene démarre après création vérifiée d'une
partie. Le [guide du prototype](prototype-exploration.md) décrit l'exploration.

Une erreur réseau, HTTP, JSON ou de version affiche un message d'échec
dans BootScene et un diagnostic dans la console. Le navigateur effectue
des contrôles de chargement limités ; la validation détaillée reste
à exécuter avec l'outil Python avant publication.

## 7. Vérification du site

```powershell
bundle exec jekyll build
bundle exec jekyll serve --livereload
```

Ouvrir `http://127.0.0.1:4000/DrMaison/` et vérifier :

1. L'apparition du menu après chargement des données.
2. L'absence d'erreur de chargement dans la console.
3. La présence des cinq requêtes JSON dans l'onglet Réseau.

Utiliser le serveur HTTP Jekyll pour ces vérifications. Le dossier
`_site/` est généré ; ses fichiers ne se modifient pas manuellement.

## 8. Publication et limites

Les cinq JSON de `data/` sont publiés avec le site. La séparation entre
données élèves et données internes est logique : les fichiers internes
restent techniquement accessibles au visiteur. Aucun export ne doit
contenir de donnée personnelle réelle ou confidentielle.

`GDD/`, `docs/`, `tools/` et `tests/` sont exclus de la génération par
`_config.yml`. Les 20 parcours restent des spécifications à exécuter
dans le futur jeu. Les contrôles techniques et les verdicts calculés
ne constituent ni des essais des activités jouables ni une validation
scientifique des contenus. PAT001 reste le seul cas pris en charge.

## 9. Suivi

D02.05 (convertisseur), D02.06 (validateur), D02.07 (intégration de PAT001)
et D02.08 (chargement JavaScript) sont validés. L'affichage du chargement
a été confirmé dans le navigateur par Guillaume. D02.09 est terminé.
La clôture technique D02.10 et ses limites sont consignées dans le
[bilan du chantier D02](../decisions/D02_donnees.md).
