# D04.11 — Lecteur, inventaire et journal

## 1. Périmètre du prototype

Journal et Inventaire sont désormais disponibles dans le HUD et dans les
dialogues, fiches et transitions. Ils affichent uniquement les acquis de
la partie. Les cinq fichiers du corpus D02 ne sont pas automatiquement
transformés en documents accessibles au groupe.

La note d'essai est le seul document de ce parcours. Sa lecture reste
facultative : elle ne termine aucun objectif et ne débloque rien. Le
droit d'accès au QG apparaît comme information d'inventaire. Aucun nouveau
document médical, résultat, patient ou contenu pédagogique n'est créé.

Les sauvegardes 0.2.0 existantes restent lisibles : les champs de
consultation étaient déjà prévus et leur liste vide reste valide. La
structure générale et les versions du jeu, du format et des données
ne changent pas. Aucun fichier antérieur n'est converti à l'ouverture.

## 2. Inventaire et journal

Les catégories suivent l'ordre du GDD : Dossier médical, Livres médicaux,
Indices, Documents scientifiques, Matériel, Accès. Seules les catégories
contenant un acquis sont présentées ; l'état entièrement vide est explicite.
Le QG figure dans Accès et la note dans Documents scientifiques. Aucun
stock, capacité, favori, recherche globale ou prise de notes n'est ajouté.

Le journal présente latéralement les séquences commencées ou terminées,
avec la séquence active sélectionnée. Les entrées restent chronologiques,
sans horodatage réel, transcription des dialogues, historique des aides
ou déplacements. Un lien de ressource apparaît uniquement si elle est
acquise. La première consultation possède sa propre entrée synthétique.

Une acquisition affiche un message transitoire pendant environ quatre
secondes. Aucun badge ni compteur de nouveautés n'est sauvegardé et le
message n'est pas réaffiché à la reprise.

## 3. Lecteur partagé et retour

Les liens de l'inventaire et du journal ouvrent le même lecteur dans la
fenêtre active. Le bouton Retour ou Échap revient à la rubrique et à la
position précédentes ; Fermer quitte la consultation. La sélection, le
défilement et l'entrée du journal sont conservés pendant cet aller-retour.
Le journal est actualisé avec la première consultation sans retirer
l'entrée depuis laquelle le lecteur a été ouvert.

Depuis un dialogue ou une transition, l'obligation est temporairement
masquée sans être validée. Une seule modale est visible. À la fermeture
des archives, le dialogue retrouve sa réplique et ses commandes, avec
l'exploration toujours suspendue. Fermer les archives n'acquitte pas
l'obligation parente.

Le lecteur actuel prend en charge les paragraphes de texte de la note
factice, avec titre et version. L'entrée est commune à tous les points
d'accès. Les médias, tableaux, documents cliniques et l'encyclopédie
complète ne sont pas intégrés artificiellement à cette étape.

## 4. Enregistrement de la consultation

Lors de la première ouverture dans une partie en cours, un seul événement
`resource.read:D04_TEST_NOTE` regroupe l'ajout à `consultedResourceIds`
et l'entrée de journal `READ:D04_TEST_NOTE`. L'acquisition du document
reste distincte de sa consultation. Aucun délai minimal de lecture,
coût ou changement de progression n'est imposé.

La sauvegarde suit le même gestionnaire. En cas d'échec, le document
reste visible, la consultation reste en mémoire et Réessayer n'en
duplique pas les effets. Une ouverture répétée ne demande aucune
nouvelle écriture. Le chargement contrôle la cohérence du document,
de sa consultation, de l'événement et de l'ordre du journal.

Le service et le lecteur respectent aussi une partie terminée : lire
un document non consulté ne change alors aucun champ ni fichier.
Depuis D04.12, ces archives sont accessibles depuis
[l'écran de consultation de fin](consultation-fin.md).

## 5. Fichiers et vérifications

| Fichier | Responsabilité |
|---|---|
| `assets/js/config/resources.js` | Catalogue technique et catégories fixes |
| `assets/js/systems/ResourceSystem.js` | Accès aux acquis et première consultation idempotente |
| `assets/js/systems/ProgressionSystem.js` | Cohérence des consultations et du journal enregistré |
| `assets/js/ui/ArchiveViews.js` | Rubriques, entrées et lecteur partagé |
| `assets/js/ui/CommonPanel.js` | Navigation et restauration de la consultation |
| `assets/js/ui/ArchiveAccess.js` | Accès depuis une obligation sans la valider |
| `assets/js/ui/GameHud.js` | Commandes actives et notification transitoire |
| `tests/unit/archives.test.mjs` | Dix tests avec DOM et fichiers simulés |

Les tests vérifient les ressources non acquises, les rubriques masquées,
la première ouverture, les répétitions, le rechargement, les erreurs,
le retour à l'entrée, la lecture seule et la suspension d'un dialogue.
Ils ne vérifient pas le rendu d'un navigateur ou le stockage réel.

### Essai local à confirmer

1. Reprendre une partie 0.2.0 avant la note. Ouvrir Inventaire : seuls
   les acquis sont visibles, ou un message vide au tout début.
2. Ouvrir Journal : choisir une séquence déjà commencée ; aucune
   séquence future ne doit être proposée.
3. Acquérir la note à l'accueil. Vérifier la notification transitoire,
   puis la rubrique Documents scientifiques et le bouton Lire la ressource.
4. Lire, revenir, ouvrir le même texte depuis son entrée de journal.
   Vérifier le retour à la même entrée et l'absence de doublon de première
   consultation, y compris après Retour au menu puis rechargement.
5. Pendant le dialogue de conclusion, ouvrir Inventaire puis le lecteur.
   Fermer : retrouver la même réplique, sans déplacement ni fin du dialogue.
6. Vérifier Échap, Fermer, la taille de texte à 150 % et le défilement.

Voir les [interfaces communes](interfaces-communes.md), le
[parcours technique](../architecture/progression-technique.md) et le
[suivi D04](../decisions/D04_progression_reprise.md).
