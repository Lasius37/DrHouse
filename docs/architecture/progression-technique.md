# D04.09 — Scénario technique de progression

Statut : parcours et changement de version validés par Guillaume ;
implémentation réalisée, essai dans le navigateur confirmé par Guillaume.
Références : GDD_03, lot L2 ; GDD_05, MC05.01 à MC05.08,
MC05.11 et MC08.05 à MC08.11.

## 1. Périmètre

Éprouver les objectifs séquentiels, les droits d'accès, les événements
définitifs et la reprise des obligations dans les deux pièces existantes.
Ce parcours est un essai technique, sans activité clinique. Il ne constitue
ni le prologue pédagogique définitif ni un chapitre de PAT001.

## 2. Parcours implémenté

| Séquence | Mission | Objectif actif et condition de validation | Effets définitifs |
|---|---|---|---|
| P — Accueil technique | Prise en main | Terminer le dialogue d'accueil avec le PNJ | Dialogue accompli, droit d'accès au QG acquis |
| P — Accueil technique | Attribution du cas | Au QG, confirmer explicitement PAT001 intermédiaire | Choix et renommage existants, mission et séquence P accomplies, transition en attente |
| D04_TEST — Vérification technique | Acquisition d'essai | Revenir à l'accueil et interagir avec le PNJ | Ressource factice D04_TEST_NOTE acquise une fois, objectif accompli |
| D04_TEST — Vérification technique | Acquisition d'essai | Revenir au QG et terminer le dialogue de conclusion technique | Dernier objectif, mission et séquence accomplis, fin technique |

La note d'essai contient uniquement une consigne technique neutre. Son
acquisition sert à éprouver le journal et l'inventaire ; sa lecture n'est
pas une condition à cette étape. Le lecteur et les consultations
obligatoires sont traités à D04.11.

Le passage au QG reste verrouillé avant le dialogue d'accueil. Après
obtention du droit, les déplacements restent libres entre les deux pièces.
Une interaction anticipée n'accorde aucun acquis et ne change pas l'objectif.
Les missions et objectifs futurs restent masqués dans l'interface.

## 3. Obligations et reprise

1. Une action validée applique ses conséquences en une seule modification
   de GameState : acquisitions, journal, objectif et éventuelle fin de mission.
2. Les identifiants d'événements sont stables. Une répétition ne change
   ni les acquisitions, ni le journal, ni la révision.
3. La fin de P enregistre la transition vers D04_TEST avant de l'afficher.
   Continuer est obligatoire pour entrer dans la nouvelle séquence.
4. Un dialogue obligatoire interrompu reprend depuis son début. Une
   transition non acquittée est réaffichée au chargement ; une transition
   déjà acquittée n'est pas rejouée.
5. La fin technique ne produit aucun verdict médical, aucun résultat
   d'analyse et aucun coût. Après sauvegarde confirmée, la partie devient
   consultable en lecture seule.

Seuls les éléments d'interface nécessaires à ces obligations sont ajoutés
à D04.09. Le [HUD commun, les aides et les commandes générales](../guides/interfaces-communes.md)
sont ajoutés à D04.10 ; le lecteur, l'inventaire et le journal restent à D04.11.

## 4. Données et responsabilités

- `assets/js/config/technicalScenario.js` : description fixe du parcours,
  missions, objectifs, conditions, droits et dialogues, hors exports D02.
- `assets/js/systems/ProgressionSystem.js` : disponibilité des actions,
  validation des conditions, effets groupés et résolution de la progression.
- `assets/js/core/GameState.js` et `stateValidation.js` : état initial actif
  et validation structurelle ; ProgressionSystem contrôle le catalogue et
  la cohérence du parcours lors des actions et du chargement.
- `assets/js/systems/PatientConfirmationService.js` : confirmation existante
  intégrée aux conditions de progression, sans doubler l'événement.
- `assets/js/systems/LoadGameService.js` : contrôle du parcours et reprise
  des obligations connues, sans recalcul des acquis enregistrés.
- `assets/js/scenes/HospitalScene.js` et `assets/js/ui/` : accès au QG,
  objectif courant et modales obligatoires, sans logique métier dupliquée.
- `assets/js/ui/ProgressionPanel.js` : dialogue ou transition suspendant
  l'exploration, dernier bouton attendant la sauvegarde, réessai sur erreur.
- `assets/js/systems/ProgressionPersistence.js` : validation puis attente
  de sauvegarde, renouvellement de permission depuis un réessai explicite.
- `tests/unit/progression.test.mjs` : parcours, refus anticipés, répétitions,
  transitions interrompues, reprise et fin ; tests existants adaptés.

Les conditions de lieu, les missions, les objectifs et les conséquences
sont décrits dans la configuration. Le moteur applique ces effets et
contrôle le parcours technique connu ; il ne prétend pas encore gérer
les règles scientifiques ou tous les futurs scénarios pédagogiques.

## 5. Compatibilité validée

Le changement introduit des obligations et des identifiants absents des
sauvegardes D04.08. Pour respecter le refus de migration et le contrat
de versions exactes, utiliser une version du jeu **0.2.0** et une version
du socle avant patient **PROTO_D04 v2**.

Le format de sauvegarde reste 1.0, les référentiels 1.0 et PAT001 v6 :
ni la structure générale du fichier ni les classeurs ne changent.
La version du jeu distingue aussi les sauvegardes après confirmation PAT001.

Conséquence : les fichiers d'essai actuels restent intacts mais sont
refusés par cette nouvelle version. Les essais de D04.09 commencent avec
une nouvelle partie. Aucune conversion automatique ni modification des
anciens fichiers n'est prévue.

## 6. Décisions validées

1. Adopter le parcours technique du tableau, avec séquence D04_TEST
   distincte des chapitres pédagogiques C1 à C8.
2. Adopter la nouvelle version du jeu et recommencer les parties d'essai,
   en conservant les anciens fichiers sans les convertir.

## 7. Vérifications et essai local

Treize tests dédiés couvrent les conditions, l'événement groupé, les
répétitions, la découverte, les dialogues interrompus, la transition,
l'acquisition, l'erreur d'écriture y compris en fin, le catalogue, les versions,
le verrou de modale et le raccordement des obligations à la scène.
Les fichiers et le rendu sont simulés ; les fenêtres natives et le
parcours visuel restent à vérifier dans Edge ou Chrome.

```powershell
node --test tests/unit/*.test.mjs
```

1. Recharger le site et créer une nouvelle partie fictive 0.2.0.
2. Tenter le passage vers le QG : accès fermé et consigne affichée.
3. Terminer le dialogue avec le PNJ de l'accueil : objectif PAT001,
   passage autorisé. Le dialogue doit suspendre l'avatar.
4. Au QG, confirmer PAT001. Après sauvegarde et renommage, vérifier la
   transition obligatoire vers la séquence de vérification technique.
5. Avant de la confirmer, recharger la page et charger la sauvegarde :
   la transition doit réapparaître. Continuer doit activer l'objectif de note.
6. Revenir à l'accueil et terminer l'échange avec le PNJ : la note est
   acquise et l'objectif demande de retourner au QG. Réinteragir à
   l'accueil ne doit pas créer une deuxième note.
7. Au QG, ouvrir le dialogue de conclusion. Avant la dernière validation,
   attendre l'écriture puis recharger : l'échange doit reprendre au début.
8. Terminer et attendre la sauvegarde : consultation en lecture seule,
   journal technique, aucun verdict médical. Recharger ce fichier doit
   proposer Consulter, sans autorisation d'écriture.

Depuis D04.11, [l'inventaire, le lecteur et le journal](../guides/archives-ressources.md)
permettent de consulter la note acquise. Sa lecture reste facultative.
Une ancienne sauvegarde 0.1.0 doit être refusée et rester intacte.
