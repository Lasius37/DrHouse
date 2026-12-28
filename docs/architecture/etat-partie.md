# D04.02 — État de partie et contrat de versions

## 1. Statut et responsabilités

Contrat validé par Guillaume à D04.02, avant implémentation de GameState.
Références : GDD_03, ensemble conceptuel D07 ; GDD_05, MC05 et MC08.

Trois ensembles restent distincts :

1. Les données fixes D02 : catalogues, référentiels, simulation et cas,
   chargés dans le registre Phaser sous `gameData`.
2. L'état de partie : acquisitions et validations propres au groupe,
   sérialisables en JSON et indépendantes de Phaser ou du DOM.
3. La session : accès au fichier, état de l'écriture, fenêtres ouvertes,
   commandes, brouillons et réglages. Elle n'est pas sauvegardée.

GameState portera le deuxième ensemble. Le gestionnaire de sauvegarde
écrira un instantané de cet état ; les scènes et interfaces ne modifieront
pas directement les données D02 ni un objet de partie partagé librement.
Ce document décrit le contenu logique, pas l'enveloppe chiffrée D04.03.

## 2. Blocs de l'état persistant proposés

| Bloc | Contenu et invariants |
|---|---|
| `metadata` | `gameId` stable, `createdAt` immuable, `revision` entière positive, `status` : `inProgress` ou `completed`, `savedAt` associé à l'instantané écrit |
| `versions` | Les quatre dimensions de compatibilité décrites ci-dessous |
| `group` | `className`, `name` obligatoire et immuable après création, `memberCount` entier positif ; champs textuels non vides |
| `patient` | `null` avant confirmation ; ensuite objet `{ id, difficulty }` définitif. La version est portée par `versions.scenario` |
| `progression` | Chapitre, mission et objectif actifs par identifiants ; listes des éléments accomplis ; transition ou dialogue obligatoire restant à acquitter |
| `world` | Identifiants des lieux découverts et du dernier lieu enregistré ; aucune coordonnée précise ni orientation de l'avatar |
| `acquisitions` | Droits, ressources, indices, objets et prélèvements définitivement acquis ; identifiants uniques |
| `consultedResourceIds` | Ressources ouvertes au moins une fois ; aucune liste d'aides consultées |
| `journal` | Entrées définitives de progression et liens vers les ressources acquises, sans notes libres ni copie des échanges complets |
| `appliedEventIds` | Clés des événements définitifs déjà appliqués, pour empêcher la répétition de leurs effets ; aucun compteur de tentatives |
| `decisions` | Choix définitivement validés, référencés par identifiants ; vide avant toute décision |
| `results` | Résultats effectivement obtenus, leurs coûts et provenance ; vide avant toute activité |
| `medicalTime` | Temps médical consommé et éventuel instantané figé de fin C7 ; aucun coût d'exploration ni horloge réelle |
| `outcome` | Bilan définitif, ou `null` avant la fin ; jamais recalculé au chargement |

Les détails métier de `decisions`, `results` et `outcome` seront définis
lors des mécaniques correspondantes. D04 n'ajoute pas les analyses ou
un verdict médical ; ces blocs restent vides dans le parcours technique.
Sa fin technique sera identifiée comme telle, sans fabriquer de bilan
PAT001. Le temps médical reste à zéro dans ce prototype.

D04 ne collecte pas de prénoms dans le prototype. Leur ajout facultatif
attendra la confirmation de la
politique de l'établissement prévue par le GDD.

## 3. Quatre versions distinctes

| Dimension | Proposition initiale | Règle |
|---|---|---|
| `versions.game` | `"0.1.0"`, valeur actuelle de APP_CONFIG | Version exacte du code diffusé ; réviser avant une diffusion incompatible, puis geler pendant un cycle de séances |
| `versions.saveFormat` | `"1.0"` | Contrat de structure de la partie et de son enveloppe ; distinct du schemaVersion des JSON D02 |
| `versions.references` | `"1.0"` | Version explicite du corpus commun D02, indépendante de la version de structure JSON |
| `versions.scenario` | `{ id: "PROTO_D04", version: 1 }` avant confirmation dans le prototype | Identifie le socle technique ; ne prétend pas être le prologue pédagogique définitif |

À la confirmation de PAT001 : `patient` devient
`{ id: "PAT001", difficulty: "intermediate" }` et `versions.scenario`
devient `{ id: "PAT001", version: 6 }`. Le modèle impose leur cohérence.
Le libellé de fichier Debut ne constitue pas un identifiant de patient.

La version de référentiels `"1.0"` désigne le corpus commun issu des
classeurs contrôlés à D02 :

- encyclopédie : `A5FEA3D4D29ED1C90B66DFBB4630EDC0892A71044410674119357E7E1DC968EF` ;
- référentiels : `423474A06F343CCBB7BE4E3E330D054256A66F79B8CF719C03409EC38F25FCD9`.

La version PAT001 6 correspond à l'empreinte patient contrôlée à D02 :
`D1E02DD5710D5AC08F9A8CBEA8222B22DA8EB8AA209529B6EF231CD893CE1B68`.

Un futur catalogue de versions rattachera explicitement les versions
aux métadonnées des exports. Les empreintes présentes dans les JSON
ne doivent pas être prises pour la version du format de sauvegarde.
Les ressources et règles nouvelles du prototype appartiennent à sa
version de scénario ; un changement du corpus commun impose une nouvelle
version de référentiels.

Au chargement, toute différence avec le contrat attendu du jeu diffusé
entraîne un refus explicite. Aucun ajustement, migration ou remplacement
silencieux. Une sauvegarde antérieure à l'attribution de patient n'est
pas comparée arbitrairement à PAT001 v6.

Le format provisoire non chiffré du banc d'essai D04.01 n'est pas
compatible avec ce contrat et ne devient pas une partie du jeu.

## 4. Cycle d'un événement définitif

1. Recevoir une action, vérifier les types, les références, les droits
   et les conditions du scénario, sans modifier l'état courant.
2. Si la même validation a déjà été acquise, ne pas répéter ses effets.
   Une même action rejouée utilise sa clé stable ; les règles métier
   empêchent aussi les doubles acquisitions.
3. Préparer un nouvel état cohérent regroupant tous les effets :
   progression, droits, entrée de journal et éventuel résultat/coût.
4. Appliquer ce nouvel état une seule fois et incrémenter `revision`.
   Une action refusée ne change pas la révision et n'est pas journalisée.
5. Présenter l'état comme non enregistré jusqu'à la confirmation de
   l'écriture. En cas d'échec, le conserver en mémoire et proposer de
   réessayer la sauvegarde, sans rejouer l'action ni son coût.

Les déplacements libres, aides, consultations déjà acquises et
brouillons ne créent pas un événement de sauvegarde par utilisation.
Le dernier lieu est enregistré lors de la transition significative,
sans enregistrer toute la trajectoire.

Une seule écriture est active. Un instantané écrit à la révision N ne
prouve pas que N+1 est enregistré si l'état a changé entre-temps.
La session conserve donc séparément `lastSavedRevision`.

`savedAt` est l'horodatage attaché à l'instantané préparé pour une
écriture. Il ne devient une date de sauvegarde réussie qu'après
fermeture du flux et vérification. La session ne met à jour son
indicateur de réussite qu'à ce moment. Une tentative échouée ne remplace
pas la date ou la révision de dernière réussite affichée.

## 5. Données de session exclues du fichier

- Handles de fichier/dossier et autorisations du navigateur.
- État d'écriture, erreur technique courante, dernière révision confirmée.
- Position précise, touches enfoncées, caméra, animation et réplique lue.
- Fenêtres et filtres ouverts, sélections non validées et manipulations.
- Réglages de confort et consultations d'aide.

À la reprise, les droits d'accès au fichier sont vérifiés de nouveau.
Le dernier lieu est résolu vers un point d'arrivée autorisé ; une
obligation non acquittée est réaffichée depuis son début. Une partie
`completed` ouvre uniquement les interfaces de consultation.

## 6. Décisions validées

1. Séparer données fixes, état persistant et session ; appliquer les
   actions via GameState sans mutations directes par les scènes.
2. Retenir les quatre versions proposées et l'identité `PROTO_D04`
   pour le socle avant attribution, puis PAT001 v6 après confirmation.
3. Ne pas collecter les prénoms dans D04 ; conserver classe, groupe et
   effectif, avec des identités fictives pour les essais techniques.
4. Ne jamais annoncer une sauvegarde réussie avant confirmation ; une
   nouvelle tentative d'écriture ne rejoue pas les effets métier.

Ce document ne remplit pas encore GameState.js ou EventBus.js et ne
modifie ni les données D02 ni les réglages du navigateur. Les décisions
de protection du fichier seront traitées séparément à D04.03.
