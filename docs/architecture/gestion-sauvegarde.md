# D04.05 — Gestionnaire de sauvegarde

## 1. Responsabilité

`assets/js/systems/SaveManager.js` relie GameState, SaveCodec et un handle
de fichier déjà fourni par un contrôleur. Le contrôleur choisit le nom
et le dossier ; le service D04.06 prépare le premier fichier. Le
gestionnaire ne présente aucun sélecteur. Depuis D04.07, il crée aussi
la copie vérifiée nécessaire au renommage demandé par le contrôleur.

Depuis D04.06, le [menu de création](../guides/creation-partie.md)
fournit le handle d'un nouveau fichier et attend l'initialisation avant
de démarrer l'exploration. Depuis D04.08, le [chargement](../guides/chargement-partie.md)
fournit le handle d'une partie vérifiée, sans réécriture à l'ouverture.

Le gestionnaire réalise les écritures automatiques après les événements
définitifs, une seule à la fois. Il ne contient aucun stockage de secours
dans le navigateur et ne crée pas de fichier `.bak`.

## 2. Initialisation

Le constructeur reçoit une instance GameState, un handle de fichier et
des options facultatives : `isNew` (false par défaut) et `clock` (date
ISO UTC courante par défaut).

`initialize()` vérifie le fichier avant de permettre la persistance :

- Nouveau fichier : le contrôleur doit avoir créé un fichier absent
  auparavant, sans écrasement. Le gestionnaire exige qu'il soit vide,
  que la partie soit en cours et que l'écriture soit autorisée. Il
  effectue ensuite la première sauvegarde et attend sa vérification.
- Fichier existant : le contenu doit être déchiffrable, validé et égal
  à l'état fourni, indépendamment de l'ordre des propriétés JSON.
  Il n'est pas réécrit uniquement parce qu'il est ouvert.
- Partie en cours : `queryPermission({ mode: "readwrite" })` doit renvoyer
  `granted`. Le gestionnaire ne demande jamais une autorisation depuis
  une tâche automatique. Le contrôleur devra obtenir l'accord par une
  action explicite du joueur.
- Partie terminée : chargement en lecture seule, sans demande
  d'autorisation d'écriture ni ouverture de flux.

La lecture contrôle la taille de File avant de demander son texte.
Le maximum reste celui du format, soit 4 Mio. Le contrôleur ne lance
pas une partie en cours tant que l'initialisation n'a pas réussi.

## 3. File d'écriture et confirmation

1. Un événement GameState signale que des changements sont à enregistrer.
2. Le gestionnaire prend un instantané daté de la révision courante et
   le chiffre avec `SaveCodec(validateSavedState)`.
3. Il vérifie la permission, compare le fichier au dernier contenu
   connu, puis ouvre un flux en demandant `mode: "exclusive"`.
4. Il compare encore le contenu après ouverture du flux, avant d'écrire,
   pour détecter un changement intervenu entre ces deux opérations.
5. Il écrit, ferme le flux, relit les octets à l'identique, puis vérifie
   à nouveau le décodage et la validation du contenu.
6. Après réussite seulement, il actualise `lastSavedRevision` et
   `lastSavedAt` dans la session.

Si d'autres événements arrivent pendant une écriture, ils restent dans
GameState. La suivante prend la révision la plus récente : plusieurs
événements rapprochés peuvent être enregistrés dans le même instantané,
sans perdre leurs effets définitifs. Une révision N confirmée ne suffit
pas à déclarer N+1 enregistrée.

Les notifications d'état sont synchrones et destinées à l'affichage.
Une exception d'affichage est signalée dans la console sans transformer
une écriture valide en échec ni interrompre les autres écouteurs.

## 4. Échec, conflit et réessai

En cas d'erreur, les changements restent dans GameState. La dernière
révision confirmée et sa date sont conservées ; les nouvelles écritures
automatiques sont suspendues. `retry()` réessaie l'état courant après
correction du problème, sans rejouer les événements ou leurs coûts.

Un contenu modifié extérieurement n'est pas écrasé. Le seul autre contenu
accepté au réessai est celui, exact, de la dernière tentative propre à
cette session : cela permet de reprendre lorsqu'une fermeture a réussi
mais que la relecture a été interrompue. Cette tentative n'est jamais
présentée comme confirmée avant une vérification réussie.

Si le contenu relu est incorrect ou ne correspond plus aux octets connus,
le gestionnaire refuse d'écrire. Il ne tente pas de réparation automatique
et ne prétend pas pouvoir restaurer un disque défaillant. L'interface
d'erreur et les actions adaptées seront raccordées aux étapes suivantes.

## 5. État de session et cycle de vie

`getStatus()` renvoie une copie immuable contenant :

| Champ | Sens |
|---|---|
| `state` | `uninitialized`, `saving`, `saved`, `dirty`, `error`, `readOnly` ou `disposed` |
| `currentRevision` | Révision de GameState |
| `lastSavedRevision` | Dernière révision réellement confirmée, 0 avant la première réussite |
| `lastSavedAt` | Horodatage de l'instantané confirmé, null avant la première réussite |
| `isDirty` | La révision courante n'est pas encore confirmée sur disque |
| `error` | Message de diagnostic ou null ; l'interface fournira le texte adapté aux élèves |

`subscribe(listener)` observe les états et renvoie une fonction de
désabonnement. `flush()` attend les écritures déjà déclenchées et
signale un éventuel échec ; il ne crée pas une nouvelle sauvegarde
simplement pour quitter ou consulter le statut.

La dernière écriture de fin est confirmée avant de passer à `readOnly`.
`dispose()` retire l'abonnement à GameState et les écouteurs d'affichage.
Il refuse une fermeture pendant une initialisation, une écriture ou avec
des changements non enregistrés. Une fermeture déjà effectuée est sans
effet supplémentaire.

`cancelCreation()` est réservé au formulaire D04.06 : fichier nouveau,
aucune révision sauvegardée, état toujours à la révision 1, aucun travail
asynchrone actif. Il désabonne le gestionnaire sans supprimer le fichier
éventuel ; une partie déjà commencée ou sauvegardée ne peut pas utiliser
cette annulation pour perdre ses progrès.

Depuis D04.07, `renameFile(directoryHandle, name)` coordonne la copie
vérifiée, le changement de cible et le retrait du provisoire. Il exige
une révision confirmée avant de commencer. Les écritures automatiques
sont suspendues pendant ce changement, puis reprennent sur la nouvelle
cible. `getFileHandle()` permet au contrôleur de synchroniser la session.
`retry()` reprend un renommage incomplet avant les écritures en attente.
La fermeture est refusée tant que son nettoyage reste à terminer.
Le [guide de confirmation](../guides/confirmation-patient.md) détaille
les invariants, conflits et limites.

## 6. Vérifications et limites

```powershell
node --test tests/unit/save-manager.test.mjs tests/unit/game-state.test.mjs tests/unit/save-codec.test.mjs
```

Les 12 tests du gestionnaire couvrent confirmation différée, événements
rapprochés, échec et réessai, relecture interrompue, conflit externe,
permissions, nouveau fichier non vide, attachement sans réécriture,
lecture seule, fin, attente de sortie et nettoyage. Avec les 13 tests
du socle et les 9 du codec, 34 contrôles réussissent.

Le chiffrement et la validation sont réels ; les fichiers et leurs flux
sont simulés en mémoire. Aucun fichier de partie réel n'est créé ou
modifié par ces tests. L'interface du prototype D03 reste inchangée.

Le verrou exclusif est demandé à l'API du navigateur. Sa disponibilité
effective sur les versions et supports ciblés doit être confirmée ; il
ne constitue pas une garantie universelle contre un autre programme.
La comparaison du contenu réduit les conflits détectables sans promettre
une transaction atomique globale. La fermeture du flux est nécessaire,
mais la robustesse face à une coupure ou un disque réseau reste à tester.

[MDN — createWritable](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemFileHandle/createWritable)
décrit le verrou exclusif, les permissions et la fermeture du flux.
Voir aussi le [format chiffré](format-sauvegarde.md), le
[contrat de partie](etat-partie.md) et le
[suivi D04](../decisions/D04_progression_reprise.md).
