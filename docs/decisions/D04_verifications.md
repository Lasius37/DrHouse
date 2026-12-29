# D04.13 — Vérifications du socle progression et reprise

## 1. Périmètre et résultat

Contrôle du parcours technique en version 0.2.0, socle PROTO_D04 v2,
PAT001 v6. Les étapes D04.01 à D04.12 sont implémentées et Guillaume
a confirmé leur fonctionnement local au fil du développement. Ces
confirmations ne constituent pas une recette exhaustive sur les postes
et supports de l'établissement.

Résultats de D04.13 : 121 tests automatisés réussis, sept exports D02
validés et identiques à leur reconversion en mémoire, génération Jekyll
réussie, contrôle des liens et de la publication. La clôture D04.14
reste une étape distincte.

## 2. Contrôles automatisés

| Suite sous `tests/unit/` | Tests | Couverture principale |
|---|---:|---|
| `exploration.test.mjs` | 7 | Déplacements, proximité, dialogues, commandes et transitions de pièce |
| `game-state.test.mjs` | 13 | État, événements groupés, invariants et idempotence |
| `save-access.test.mjs` | 7 | Banc d'essai : fichiers simulés, collisions et copie vérifiée |
| `save-codec.test.mjs` | 9 | Format, validation, aller-retour et refus des fichiers invalides |
| `save-manager.test.mjs` | 12 | Flux sérialisés, erreurs, conflits, réessais et fermeture |
| `new-game.test.mjs` | 11 | Création préalable, groupe, collisions, annulation et menu |
| `patient-confirmation.test.mjs` | 11 | Choix définitif, renommage, échecs et absence d'écrasement |
| `load-game.test.mjs` | 12 | Résumé, permissions, compatibilité, reprise et lecture seule |
| `progression.test.mjs` | 13 | Droits, objectifs, missions, obligations, acquisition et fin technique |
| `common-interfaces.test.mjs` | 11 | HUD, aides, confort, clavier et retour menu |
| `archives.test.mjs` | 10 | Ressources acquises, lecture unique, journal, retour et répétitions |
| `consultation.test.mjs` | 5 | Fin confirmée, archives sans écriture, sortie et nettoyage |
| **Total** | **121** | **Aucun échec, test ignoré ou annulé** |

Commande exécutée depuis la racine :

```powershell
node --test tests/unit/*.test.mjs
```

Les suites utilisent de vrais modules et Web Crypto pour le format,
mais un DOM et des fichiers simulés pour les interactions. Elles ne
reproduisent pas la physique graphique, le rendu, les fenêtres natives,
le stockage réseau ou une coupure réelle.

Environnement observé : Node v24.24.0, Python 3.13.1 dans `.venv`,
openpyxl 3.1.5 et et_xmlfile 2.0.0 fixés dans `tools/requirements.txt`.

## 3. Sources et exports D02

Les trois empreintes locales correspondent aux sources de référence :

| Classeur sous `GDD/` | SHA256 |
|---|---|
| `Dr_Maison_Encyclopedie.xlsx` | `A5FEA3D4D29ED1C90B66DFBB4630EDC0892A71044410674119357E7E1DC968EF` |
| `Dr_Maison_Referentiels_medicaux.xlsx` | `423474A06F343CCBB7BE4E3E330D054256A66F79B8CF719C03409EC38F25FCD9` |
| `Dr_Maison_Patient_001.xlsx` | `D1E02DD5710D5AC08F9A8CBEA8222B22DA8EB8AA209529B6EF231CD893CE1B68` |

Contrôles exécutés :

```powershell
.\.venv\Scripts\python.exe -B -X utf8 tools/data/convert_data.py --dry-run
.\.venv\Scripts\python.exe -B -X utf8 tools/validation/validate_data.py
```

La simulation prépare sept exports sans écrire. Une comparaison
complémentaire a appelé `build_exports()` puis `serialize_exports()`
en mémoire, sans `write_exports()` : les sept résultats sont identiques
octet pour octet aux fichiers présents.

Validation : sept fichiers réussis, 17/17 verdicts vérifiés sur les
données, 20 spécifications de parcours contrôlées. L'avertissement
historique de P20 sur les profils S1 demeure inchangé et non bloquant.
Ces 20 parcours n'ont pas été exécutés dans le jeu ; les mécaniques
cliniques correspondantes ne font pas partie de D04.

## 4. Publication et dépôt

`bundle exec jekyll build` réussit. Les avertissements Ruby concernant
les futures dépendances standard base64/bigdecimal restent non bloquants ;
aucune dépendance n'a été changée pour les masquer.

La revue de publication a révélé que le fichier racine `AGENTS.md`
était copié comme document statique. Correction dans `_config.yml` :
exclusion explicite, puis vérification de son absence après régénération.
Un serveur Jekyll déjà lancé doit être redémarré pour relire cette
configuration. Cela ne modifie pas les consignes dans le dépôt.

Le contrôle de sortie porte sur :

- correspondance des modules, styles et SVG entre sources et site généré ;
- existence des imports relatifs et des liens locaux de documentation ;
- absence de GDD, docs, tools, tests, `.venv`, AGENTS.md et fichiers
  `.drmaison` dans la sortie publiée ;
- règles Git excluant GDD, `.venv` et les sauvegardes ; aucune source
  GDD ni sauvegarde trouvée dans la liste des fichiers suivis ;
- absence de stockage de secours localStorage/IndexedDB/sessionStorage
  et de sauvegarde périodique dans les modules du jeu ;
- `git diff --check` sans erreur de contenu.

Le site public distant n'a pas été déployé ni vérifié dans cette étape.
Le dépôt contient les modifications et nouveaux fichiers du chantier ;
aucun commit, push ou changement de branche n'a été effectué par l'assistant.

## 5. Rapprochement avec les critères GDD

| Critères GDD_05 | État dans le périmètre D04 |
|---|---|
| MC-T01 à MC-T03 | Deux pièces, collisions, proximité et verrou QG vérifiés ; long couloir, caméra de suivi et navigation rapide non implémentés |
| MC-T04 | Objectif obligatoire et consultation imbriquée couverts dans le parcours technique |
| MC-T05 | Journal, lecteur et absence de doublon couverts ; marqueurs cliniques C3 hors périmètre |
| MC-T06 à MC-T13 | Activités, analyses, décisions et temps médicaux hors périmètre ; aucune validation jouable revendiquée |
| MC-T14 | Aide sans coût et retour à l'interface couverts ; mini-jeux et brouillons de manipulation futurs |
| MC-T15 | Création et renommage testés en mémoire ; faisabilité native Edge/Chrome confirmée dans le banc d'essai |
| MC-T16 | Effets techniques groupés testés ; résultats médicaux et coûts non implémentés |
| MC-T17 | Lieu enregistré, arrivée prédéfinie et dialogues interrompus couverts ; activités cliniques futures |
| MC-T18 | Refus de permission, corruption et versions incompatibles couverts sans écrasement |
| MC-T19 | Fin, rechargement et archives sans écriture couverts ; essai local confirmé par Guillaume |
| MC-T20 | Attente de sortie, erreurs et perte de permission simulées ; panne réseau et fermeture brutale à tester sur support réel |
| MC-T21 | Objectif unique, missions successives et obligations couverts par le scénario technique |
| MC-T22 | Fonctionnement local confirmé ; recette scolaire avec plusieurs groupes, postes et supports non réalisée |

## 6. Limites conservées et essais externes restants

1. Navigateurs : l'essai initial distingue Edge/Chrome disponibles et
   Firefox indisponible pour les fichiers externes, sans secours. Les
   versions exactes des navigateurs, les résolutions et supports réels
   utilisés ne sont pas tous consignés.
2. Stockage : la copie vérifiée puis le retrait ne constituent pas un
   renommage atomique global. Une interruption peut laisser deux fichiers ;
   aucun nettoyage automatique des doublons n'est fait après rechargement.
3. Supports : tester sur les postes et dossiers cibles du collège la
   fermeture/réouverture, les droits révoqués, la portabilité interposte,
   la perte de connexion et une interruption. Utiliser uniquement des
   parties fictives dédiées ; aucune garantie de résistance aux coupures
   n'est tirée des tests en mémoire.
4. Contenus : deux pièces, une note textuelle factice et une fin technique.
   Pas de prologue pédagogique définitif, chapitres C1–C8, activité de
   laboratoire, verdict médical ou validation des 20 parcours du cas.
5. Présentation : mini-carte schématique, navigation rapide indisponible,
   médias du lecteur non intégrés ; plein écran demandé volontairement.
   Le son est uniquement dans les paramètres, selon le choix de Guillaume.
6. Protection : la limite de la clé distribuée avec l'application,
   acceptée à D04.03, reste documentée dans le
   [format de sauvegarde](../architecture/format-sauvegarde.md).

Le contrôle local D04.13 est terminé. La
[clôture technique D04.14](D04_cloture.md) s'appuie sur ce bilan sans
confondre le socle technique avec un jeu pédagogique complet ou une
recette de déploiement scolaire.
