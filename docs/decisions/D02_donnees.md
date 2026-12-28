# D02 — Structuration et intégration des données

## 1. Bilan du chantier

Le chantier D02 est clôturé techniquement. Les trois classeurs de
référence alimentent sept JSON contrôlés, dont cinq sont chargés par
l'application. PAT001 v6 est le seul cas pris en charge.

Cette clôture couvre les données et leur chargement. Elle ne constitue
pas une livraison des chapitres, des activités ou d'un parcours jouable
complet. Aucun déploiement n'a été effectué au titre de cette clôture.

## 2. Avancement

| Étape | Résultat |
|---|---|
| D02.00 — Cadrage | Validé |
| D02.01 — Audit et consolidation | Validé, contrôle final des trois classeurs terminé |
| D02.02 — Modèle logique | Validé |
| D02.03 — Formats JSON | Validés |
| D02.04 — Règles de validation | Validées |
| D02.05 — Convertisseur Python | Opérationnel, simulation et écriture |
| D02.06 — Validateur Python | Sept fichiers et 17 verdicts contrôlés |
| D02.07 — Intégration de PAT001 | Exports conformes aux sources, PAT001 v6 |
| D02.08 — Chargement JavaScript | Opérationnel, affichage confirmé par Guillaume dans le navigateur |
| D02.09 — Documentation | Guide des données et documentation existante actualisés |
| D02.10 — Clôture | Bilan et vérifications finales consignés dans ce document |

Les arbitrages D02.A01 à D02.A22 validés pendant le chantier priment
sur les conventions antérieures contradictoires des GDD. Le présent
bilan synthétise l'implémentation ; il ne reconstitue pas le texte de
ces arbitrages sous de nouveaux numéros.

## 3. Principes conservés

1. Les classeurs sont les sources de référence ; les JSON sont générés.
   Les identifiants documentaires et le modèle relationnel sont conservés.
2. Les données éditoriales, de présentation et les formules ne font pas
   partie des exports. Les références et les booléens sont normalisés.
3. Les examens documentaires EXA sont distincts des analyses jouables ANA.
   Les manifestations complémentaires restent dans les référentiels.
4. Les 40 maladies sont couvertes documentairement ; huit ne disposent
   pas de simulation de laboratoire prévue. PAT001 reste le seul cas.
5. Les données élèves et internes sont séparées logiquement. Cette
   séparation n'assure aucune confidentialité sur un site statique.
6. Les réactifs EXP001 à EXP006 et traitements TRT001 à TRT006 sont
   fictifs. Signatures et niveaux sont des conventions ludiques sans
   correspondance biologique ou thérapeutique réelle.
7. Les tests sont exportés sous `tests/`. Les combinaisons C5 couvrent
   les sept analyses et les vingt types de prélèvements, soit 140 couples.

## 4. Sources contrôlées à la clôture

| Classeur dans GDD/ | SHA256 |
|---|---|
| `Dr_Maison_Encyclopedie.xlsx` | `A5FEA3D4D29ED1C90B66DFBB4630EDC0892A71044410674119357E7E1DC968EF` |
| `Dr_Maison_Referentiels_medicaux.xlsx` | `423474A06F343CCBB7BE4E3E330D054256A66F79B8CF719C03409EC38F25FCD9` |
| `Dr_Maison_Patient_001.xlsx` | `D1E02DD5710D5AC08F9A8CBEA8222B22DA8EB8AA209529B6EF231CD893CE1B68` |

Les empreintes ont été recalculées sur les classeurs locaux. Une
conversion en mémoire a confirmé la concordance exacte des sept
fichiers exportés avec ces sources, sans réécrire les JSON.

## 5. Vérifications et résultats

1. Le validateur Python termine avec le code de sortie 0 : sept fichiers
   validés, 17/17 verdicts vérifiés sur les données et 20 spécifications
   de parcours contrôlées.
2. Les contrôles JavaScript réalisés pendant D02.08 couvrent les cinq
   fichiers réels, les erreurs de réseau, HTTP, JSON, structure et
   version, ainsi que l'enregistrement des données après réussite.
3. Les chemins calculés depuis le module ont été vérifiés avec et sans
   préfixe de site. Guillaume a confirmé le message de réussite dans
   le navigateur. Aucun test de déploiement public n'est revendiqué.
4. `bundle exec jekyll build` réussit. Les cinq JSON générés dans
   `_site/data/` sont identiques aux fichiers sources du dépôt.
5. Les dossiers `GDD/`, `docs/`, `tools/`, `tests/` et `.venv/` sont
   absents du site généré.

## 6. Limites et avertissements conservés

- P20 contient une justification historique évoquant l'absence des
  profils S1. Les profils sont présents ; cet avertissement ne bloque
  pas la validation. Le parcours lui-même reste à exécuter.
- Les 20 parcours ne sont pas des essais de jeu réalisés. Les verdicts
  sont contrôlés par calcul sur les données, indépendamment d'un futur
  moteur de verdict du jeu.
- Le navigateur vérifie le chargement et les versions ; il ne remplace
  pas les contrôles détaillés du validateur Python.
- La validation scientifique des contenus et les essais en classe
  restent distincts des vérifications techniques de D02.
- Les avertissements Ruby concernant `base64` et `bigdecimal` pour de
  futures versions de Ruby ne bloquent pas la génération actuelle.

## 7. Utilisation et suite

Le [guide des données](../guides/donnees.md) contient les commandes de
conversion, de validation et de vérification du chargement. Il précise
les fichiers produits et les conditions de publication.

Le prochain chantier doit être cadré avec Guillaume avant toute
implémentation supplémentaire. Aucun nouveau cas, chapitre, système
de sauvegarde ou mécanisme de jeu n'est engagé par cette clôture.
