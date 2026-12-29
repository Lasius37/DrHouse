# D04.07 — Confirmation du patient et renommage

## 1. Parcours du prototype

La deuxième pièce, anciennement Bureau, sert de « QG provisoire ».
Depuis D04.09, terminer d'abord le dialogue d'accueil pour obtenir
l'accès au QG. Emprunter le passage vert à droite puis rejoindre
le PNJ orange. Espace ou clic à portée ouvre la sélection du patient
tant qu'aucun patient n'est attribué.

La fiche affiche uniquement PAT001, l'identité fictive et l'âge du
patient, ainsi que la difficulté intermédiaire. Aucun diagnostic,
indice, résultat ou classement interne n'est affiché.

Le groupe sélectionne le cas puis clique sur Confirmer PAT001. Annuler
ferme la fenêtre sans modifier la partie avant confirmation. La fenêtre
explique que le choix est définitif ; changer de patient demandera une
nouvelle partie. L'exploration est suspendue pendant le choix et la
vérification de la sauvegarde.

## 2. Modification de la partie

Le contrôleur exige la présence au QG et une autorisation d'écriture
du dossier. La demande éventuelle reste déclenchée par le bouton de
confirmation, pas par une tâche de fond.

Un seul événement `patient.confirm:PAT001` applique ensemble :

- `patient: { id: "PAT001", difficulty: "intermediate" }` ;
- `versions.scenario: { id: "PAT001", version: 6 }` ;
- la découverte des deux lieux techniques et `lastLocationId: "office"` ;
- une entrée définitive du journal sur la confirmation du cas.
- depuis D04.09, l'accomplissement de l'objectif et de la mission
  d'attribution, la fin de P et la transition obligatoire vers D04_TEST.

Le contrôleur attend la sauvegarde vérifiée de cette révision. Si une
écriture ou le renommage échoue ensuite, le choix reste verrouillé en
mémoire. Réessayer termine la persistance sans créer un deuxième
événement, une autre entrée de journal ou un nouveau patient.

## 3. Remplacement de Debut par PAT001

Le nom final remplace uniquement le composant Debut. La classe, le
groupe normalisé, le suffixe de collision éventuel et la date/heure de
création restent identiques. Les mots « Debut » contenus dans un nom
de classe ou de groupe ne sont pas remplacés.

```text
3A_Debut_LesFourmis_20261228_172436.drmaison
3A_PAT001_LesFourmis_20261228_172436.drmaison
```

À la création d'une nouvelle partie, le service contrôle désormais
l'absence des deux noms prévisibles, Debut et PAT001. Une collision
choisit le suffixe suivant avant création. Si un conflit apparaît plus
tard, aucun fichier existant sous le nom cible n'est adopté ou écrasé.
Le groupe doit résoudre le conflit avant de réessayer.

SaveManager effectue le renommage par copie vérifiée puis retrait :

1. Exiger une révision déjà sauvegardée et suspendre les nouvelles
   écritures pendant le changement de cible.
2. Vérifier la permission du dossier, l'appartenance du fichier source
   par `isSameEntry()` et son contenu connu.
3. Créer une destination absente, copier les mêmes octets chiffrés,
   relire et valider avant toute suppression.
4. Recontrôler le provisoire. Une modification externe interdit son
   retrait ; la copie valide reste conservée.
5. Basculer le gestionnaire sur la copie vérifiée puis retirer le
   provisoire et vérifier l'absence de son ancien nom.
6. Après réussite, reprendre les écritures éventuellement arrivées entre
   temps sur la nouvelle cible, puis attendre leur confirmation.

La copie est un déplacement logique des mêmes octets : elle ne change
pas le chiffrement, la date de création ni la révision sauvegardée.
La session conserve le nouveau handle et le nouveau nom, y compris si
la copie est valide mais que le retrait reste à terminer.

## 4. Échecs et limites

- Échec avant copie vérifiée : le provisoire n'est pas retiré.
- Refus de retrait : les deux fichiers sont conservés ; la copie valide
  est la cible active, mais le renommage est toujours signalé en erreur.
- Réessai : seul le fichier créé par la tentative est réutilisé après
  comparaison exacte. Une destination préexistante étrangère reste
  refusée, même si elle porte le nom attendu.
- Provisoire modifié extérieurement : aucun retrait automatique ; la
  copie valide et le contenu externe sont conservés.
- Apparition d'un nouveau fichier au nom provisoire après son retrait :
  il n'est pas supprimé par un réessai de nettoyage.

Le contexte de reprise du renommage est gardé en mémoire pendant la
session, pas dans un fichier de secours. Une interruption du navigateur
peut laisser un provisoire et une copie. La récupération après un tel
arrêt, les supports réseau et la robustesse aux coupures restent à
vérifier avec le chargement et les essais de D04.08/D04.13.
Les comparaisons ne constituent pas une transaction atomique globale
face aux autres logiciels ou à tous les supports.

## 5. Fichiers et vérifications

| Fichier | Responsabilité |
|---|---|
| `assets/js/ui/PatientSelectionPanel.js` | Choix explicite, confirmation, annulation et réessai |
| `assets/js/systems/PatientConfirmationService.js` | Événement, attente de sauvegarde et renommage |
| `assets/js/systems/SaveManager.js` | Changement de cible, copie vérifiée, retrait et contexte de réessai |
| `assets/js/systems/NewGameService.js` | Noms correspondants et prévention des collisions à la création |
| `assets/js/scenes/HospitalScene.js` | QG provisoire, interaction et pont avec l'interface HTML |
| `assets/css/main.css` | Présentation de la fiche de sélection |
| `tests/unit/patient-confirmation.test.mjs` | Onze tests de logique et de fichiers simulés |

Les tests couvrent la date et les noms, la cohérence du choix, les
permissions, l'idempotence, les collisions, les copies interrompues,
les retraits refusés, les modifications externes, les révisions arrivant
pendant la copie et le verrou de l'interface. Ils n'exécutent pas les
fenêtres natives ni les opérations sur un disque réel.

```powershell
node --test tests/unit/patient-confirmation.test.mjs
```

### Essai local à confirmer

1. Dans Edge ou Chrome, créer une nouvelle partie fictive.
2. Rejoindre le QG provisoire, s'approcher du PNJ et ouvrir la sélection.
3. Annuler une première fois : le patient reste non attribué.
4. Rouvrir, sélectionner PAT001 et confirmer. Attendre la fin de la
   vérification, puis le retour à l'exploration au même endroit.
5. Vérifier le bandeau « PAT001 confirmé — difficulté intermédiaire. ».
6. Dans le dossier de sauvegarde, vérifier que le fichier Debut de cette
   partie a été remplacé par PAT001 avec le même groupe/date/heure.
   Les fichiers des autres parties restent inchangés.
7. Interagir de nouveau avec le PNJ : le choix du patient n'est plus
   proposé et aucun nouveau fichier n'est créé.

Depuis D04.08, le [chargement](chargement-partie.md) permet de retrouver
le choix enregistré, sans le rejouer. Le choix du cas
déclenche la transition technique de D04.09 ; les chapitres de l'enquête
et les analyses restent à développer. Voir le
[suivi D04](../decisions/D04_progression_reprise.md), le
[guide de création](creation-partie.md) et le
[gestionnaire de sauvegarde](../architecture/gestion-sauvegarde.md).
