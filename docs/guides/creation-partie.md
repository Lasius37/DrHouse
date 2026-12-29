# D04.06 — Menu, groupe et création de partie

## 1. Parcours disponible

Après chargement des données, BootScene démarre MenuScene. Son menu
HTML propose Nouvelle partie, Charger une partie, Contrôles et Crédits.
Depuis D04.08, le [chargement et la reprise](chargement-partie.md) sont disponibles.

Nouvelle partie demande une classe, un nom de groupe et un effectif
entier positif. Aucun prénom n'est collecté. La classe et le nom sont
nettoyés des espaces aux extrémités, sans modifier l'identité affichée
pour les adapter au fichier. Le nom du groupe devient immuable après
création conformément au contrat de partie.

Le bouton « Choisir un dossier et créer la partie » ouvre le sélecteur
du navigateur en lecture/écriture. Une courte explication prépare les
élèves à la demande d'autorisation native. Aucun alert() personnalisé
n'est ajouté. Un navigateur incompatible ne peut pas commencer une
partie et affiche un diagnostic ; Contrôles et Crédits restent accessibles.

## 2. Fichier créé avant exploration

Le service prépare sous le dossier choisi :

```text
Dr Maison/
└── Sauvegardes/
    └── 3A_Debut_LesFourmis_20261228_172436.drmaison
```

La date et l'heure du nom sont celles de la création, en heure locale.
`metadata.createdAt` conserve le même instant en ISO UTC. Les écritures
suivantes ne changent pas ce nom. Seuls les composants du nom de fichier
sont débarrassés des espaces et caractères incompatibles ; l'identité
du groupe dans GameState n'est pas réécrite à partir du nom normalisé.

Si le nom est présent, le service cherche un suffixe `_02`, `_03`, etc.,
sans écraser l'entrée existante, y compris si c'est un dossier. Le
gestionnaire vérifie à nouveau que le fichier fourni est vide et que
les octets n'ont pas changé avant d'écrire. Le contrôle avant création
n'est pas une garantie d'allocation atomique entre plusieurs processus.

SaveManager effectue et vérifie la première écriture chiffrée. Après
réussite seulement, MenuScene place la session sous `gameSession` dans
le registre Phaser puis démarre HospitalScene. Celle-ci refuse une
session absente, non confirmée, fermée ou en erreur.

Le patient est encore `null` et le scénario est `PROTO_D04` v2. Le
prototype affiche « Partie créée — patient non attribué. ». Il n'attribue
pas PAT001 simplement parce que ses données sont chargées.
Depuis D04.07, le [choix définitif de PAT001](confirmation-patient.md)
est proposé au PNJ du QG provisoire, avec renommage vérifié.

## 3. Annulation et échec

- L'annulation du sélecteur conserve le formulaire et ne démarre pas
  de partie. Les doubles validations sont bloquées pendant l'opération.
- Un échec après préparation conserve le groupe et le même fichier pour
  Réessayer. Ce bouton demande explicitement la permission si nécessaire,
  puis réessaie sans recréer une partie ni rejouer d'événement.
- Retour au menu peut annuler une création non démarrée dont la première
  écriture n'a jamais été confirmée. `cancelCreation()` refuse une
  écriture active, une partie déjà sauvegardée ou une révision supérieure
  à 1. Aucun fichier éventuel n'est supprimé.
- Les valeurs du groupe sont verrouillées tant qu'une tentative sur
  son fichier est en attente. Après démarrage, l'ancien menu n'accepte
  plus d'actions.

Cette annulation explicite n'est pas une autorisation d'abandonner les
changements non sauvegardés d'une partie en cours. Les règles normales
de fermeture et de réessai de SaveManager restent inchangées.

## 4. Fichiers et responsabilités

| Fichier | Responsabilité |
|---|---|
| `assets/js/scenes/MenuScene.js` | Coordination du menu et démarrage de l'exploration |
| `assets/js/ui/MainMenuPanel.js` | Menu, formulaire, disponibilité, annulation et réessai |
| `assets/js/systems/NewGameService.js` | Groupe, nom du fichier, dossiers et préparation de session |
| `assets/js/systems/SaveManager.js` | Première écriture vérifiée et annulation strictement limitée à une création non démarrée |
| `assets/js/scenes/BootScene.js` | Démarrage du menu après chargement des données |
| `assets/js/scenes/HospitalScene.js` | Garde de session et rétablissement du clavier d'exploration |
| `assets/js/config/phaserConfig.js` | Enregistrement de MenuScene |
| `assets/css/main.css` | Présentation du menu HTML |
| `tests/unit/new-game.test.mjs` | Tests du service, du parcours de création et de la garde de session |

La scène du menu désactive la capture globale du clavier Phaser pour
laisser les formulaires fonctionner normalement. HospitalScene la
réactive pour les commandes d'exploration. Le menu est retiré à l'arrêt
de sa scène ; la session reste dans le registre entre les deux pièces.

## 5. Contrôle local à effectuer

Avec Jekyll démarré, ouvrir `http://127.0.0.1:4000/DrMaison/` dans Edge
ou Chrome. Utiliser uniquement des groupes et dossiers d'essai :

1. Vérifier le menu, les pages Contrôles et Crédits et le retour.
2. Ouvrir Nouvelle partie ; vérifier le refus de champs vides ou d'un
   effectif non entier, sans ouverture du sélecteur.
3. Renseigner un groupe fictif, ouvrir le sélecteur et l'annuler :
   rester sur le formulaire avec les mêmes valeurs.
4. Relancer, choisir un dossier d'essai et autoriser l'écriture :
   attendre l'arrivée dans l'accueil, avec patient non attribué.
5. Vérifier dans le dossier choisi le fichier Debut créé sous
   `Dr Maison/Sauvegardes/`. Son contenu est l'enveloppe chiffrée,
   pas le texte du groupe directement lisible.
6. Vérifier les déplacements, les deux pièces et le dialogue du
   prototype. Le menu ne doit plus couvrir le monde.
7. Dans Firefox, vérifier le diagnostic d'indisponibilité et le bouton
   Nouvelle partie désactivé, sans mode de secours.

Ces essais du menu intégré restent à confirmer par Guillaume. Les
tests automatisés simulent les fichiers et les événements de formulaire,
sans reproduire les fenêtres natives de permission ou le rendu réel.

## 6. Limites de cette étape

La première sauvegarde contient le groupe, sans patient ni dernier lieu.
Depuis D04.09, l'objectif WELCOME est actif dès la création. Le
[parcours technique](../architecture/progression-technique.md) raccorde
dialogues, découverte des lieux, droit d'accès au QG, confirmation du cas,
acquisition et transition à des événements persistants.

Le chargement après rechargement de page est ajouté à D04.08. Le HUD de
sauvegarde et le retour menu pendant l'exploration restent aux étapes
suivantes. Une création réussie ne suffit pas à valider la reprise après fermeture.

Voir le [gestionnaire de sauvegarde](../architecture/gestion-sauvegarde.md),
le [contrat de partie](../architecture/etat-partie.md) et le
[suivi D04](../decisions/D04_progression_reprise.md).
