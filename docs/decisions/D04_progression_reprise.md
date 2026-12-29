# D04 — Socle progression et reprise

## 1. D04.00 — Cadrage validé

Statut : D04 clôturé techniquement à D04.14 ; voir le
[bilan de clôture](D04_cloture.md) et les [vérifications](D04_verifications.md).
Le cadrage et les étapes locales sont validés par Guillaume. Les essais
sur les supports et postes du collège restent à réaliser.

Ce chantier correspond au lot L2 de GDD_03 section 6 : devenir capable
de jouer sur plusieurs séances. Les références fonctionnelles sont
S01/S02, S07 à S14 et la base de S16, détaillées dans GDD_05, notamment
MC04, MC05, MC07 et MC08. Le code de chantier D04 ne désigne pas
l'ensemble conceptuel « Ressource / dialogue / aide » nommé D04 dans
l'inventaire des données du GDD.

Objectif : disposer d'un état de partie unique, d'une progression
pilotée par données et d'une sauvegarde externe permettant la reprise,
avec les premières interfaces communes nécessaires.

## 2. Contraintes déjà validées dans le GDD

1. Une partie commence sans patient attribué. Classe, nom de groupe
   obligatoire et immuable, effectif et dossier cible sont recueillis
   avant le prologue. Les prénoms sont facultatifs ; leur emploi reste
   à confirmer avec l'établissement. Les essais techniques utiliseront
   des groupes et identités fictifs, sans liste réelle d'élèves.
2. Le patient et la difficulté sont confirmés définitivement au QG.
   PAT001 intermédiaire reste le seul cas pris en charge ; changer de
   cas implique une nouvelle partie.
3. Chapitre, mission et objectif sont distincts. Un seul objectif est
   actif ; le futur reste masqué. Les événements définitifs produisent
   leurs effets une seule fois.
4. Journal et inventaire référencent les ressources acquises. La première
   ouverture valide une consultation obligatoire. Aucune prise de notes
   numérique ni historique des aides.
5. L'aide est contextuelle, gratuite, répétable et uniquement demandée
   par les joueurs. Elle ne révèle pas les solutions futures.
6. La sauvegarde est un fichier externe unique `.drmaison`, créé avant
   le prologue. Aucun secours localStorage/IndexedDB, export manuel
   supplémentaire ou fichier `.bak` permanent.
7. Le nom comporte classe, Debut puis patient confirmé, groupe et
   date/heure initiales immuables. Aucun fichier existant ne doit être
   écrasé par une création ou un renommage. La copie de remplacement
   doit être vérifiée avant suppression de l'ancien fichier provisoire.
8. Les écritures sont événementielles, cohérentes et sérialisées. Une
   réussite n'est annoncée qu'après confirmation. Un échec conserve
   l'état en mémoire et permet de réessayer ; aucune garantie d'atomicité
   n'est présumée avant les essais sur les supports ciblés.
9. Le fichier contient l'état définitif et les résultats effectivement
   acquis, sans les recalculer au chargement. Les brouillons et la
   position exacte de l'avatar ne sont pas sauvegardés.
10. Le chargement vérifie le fichier sans le modifier, présente un résumé
    puis demande Reprendre ou Consulter. Une partie en cours exige
    l'écriture ; une partie terminée est consultée en lecture seule.
11. Les quatre versions (jeu, format, référentiels, scénario) doivent
    correspondre exactement. Avant attribution, la version de scénario
    est celle du prologue/socle, sans inventer de patient. Aucune migration
    automatique et aucune réécriture d'un fichier refusé.
12. La reprise utilise le dernier lieu enregistré et un point prédéfini.
    Un dialogue obligatoire interrompu reprend depuis son début, sans
    répéter les effets déjà acquis. Le retour menu attend une écriture
    en cours, sans en déclencher une nouvelle uniquement pour quitter.

## 3. Dépendances à résoudre avant implémentation générale

### 3.1. Accès aux fichiers externes

L'architecture D01 vise la File System Access API dans Chrome ou Edge.
La faisabilité sur les postes du collège reste à établir. Les essais
locaux du prototype D03 dans Firefox ne prouvent pas cette capacité.

Proposition : commencer par un test technique isolé dans un dossier
d'essai choisi par Guillaume, avec des fichiers explicitement fictifs.
Vérifier création sans écrasement, écriture, relecture après fermeture,
refus d'autorisation, collision de noms et renommage vérifié.
La portabilité et les interruptions devront être testées sur les
supports effectivement utilisés. Aucun test destructif sur une vraie
sauvegarde ne sera nécessaire à ce cadrage.

Ce test n'est ni une partie jouable sans sauvegarde, ni un mode de
secours. Un navigateur incompatible doit être signalé explicitement.

### 3.2. Format et protection

MC08.10 retient un contenu logique JSON chiffré avec intégrité, sans
mot de passe demandé aux élèves. AES-GCM est envisagé mais non prescrit.
L'algorithme établi, son intégration, la gestion de la clé et la
portabilité restent à préciser et à valider avant de coder le format.
Une application statique ne promet pas de protection anti-triche absolue.

### 3.3. Modèle et versions

Le contenu exact de GameState, les identifiants d'événements et les
versions du format, du référentiel et du prologue doivent être définis.
Les métadonnées JSON de D02 ne sont pas à confondre avec les quatre
versions de compatibilité d'une partie.

La progression et les interfaces seront éprouvées avec un scénario
technique court et explicitement provisoire. Cela ne remplace pas le
prologue pédagogique, les contenus manquants ou les chapitres de PAT001.

## 4. Découpage proposé

| Étape | Travail | Critère de sortie |
|---|---|---|
| D04.00 | Cadrage | Périmètre et ordre de travail validés |
| D04.01 | Faisabilité de la sauvegarde externe | Écriture/relecture et permissions éprouvées dans le navigateur cible ; limites des supports consignées |
| D04.02 | Modèle de partie et contrat de versions | État, événements, invariants et quatre versions documentés et validés |
| D04.03 | Format de sauvegarde et protection | Choix établis, clé et portabilité définies ; contrôles de lecture et refus explicites |
| D04.04 | État central et événements | GameState et progression sans effets doublés, indépendants du rendu |
| D04.05 | Gestionnaire de sauvegarde | Écriture unique à la fois, confirmation et reprise sur erreur |
| D04.06 | Menu, groupe et création | Fichier Debut créé avant tout démarrage de partie |
| D04.07 | Confirmation du patient | PAT001 verrouillé, nom de sauvegarde actualisé sans perte ni écrasement |
| D04.08 | Chargement et reprise | Résumé, compatibilité stricte, autorisations et lieu de reprise corrects |
| D04.09 | Objectifs, droits et transitions | Scénario technique séquentiel ; aucune action prématurée ni double acquisition |
| D04.10 | Interfaces communes | Objectif, aides, état de sauvegarde et commandes communes ; fonctions non disponibles clairement indiquées |
| D04.11 | Lecteur, inventaire et journal | Contenus acquis uniquement, consultation enregistrée une seule fois, journal distinct du contenu |
| D04.12 | Base du mode consultation | État technique terminé relu sans écriture ni action d'aventure |
| D04.13 | Vérifications et documentation | Fermeture/reprise, erreurs, événements et versions contrôlés ; limites consignées |
| D04.14 | Clôture | Socle technique et travaux restants explicités |

Ce découpage met la faisabilité de la sauvegarde en premier afin de
vérifier une contrainte bloquante avant de construire les menus et la
progression autour d'elle. Les étapes avancent séparément avec un
contrôle avant poursuite.

## 5. Fichiers concernés à terme

- `assets/js/core/GameState.js` : état de partie, actuellement vide.
- `assets/js/core/EventBus.js` : coordination des événements si le
  contrat retenu en a besoin, actuellement vide.
- `assets/js/systems/` : progression, ressources et sauvegarde.
- `assets/js/ui/` : menu, formulaires, objectifs, aides et archives.
- `assets/js/scenes/BootScene.js` et `HospitalScene.js` : raccordement
  au socle après chargement, en conservant les acquis D03.
- `data/` : description du scénario technique et des contenus communs
  à définir ; les sept exports D02 ne seront pas modifiés arbitrairement.
- `tests/` et `docs/` : contrôles reproductibles, limites et décisions.

Les noms et contrats des modules supplémentaires seront arrêtés au
moment de chaque étape. Ce cadrage n'ajoute aucune dépendance.

## 6. Hors périmètre et suivi

Pas de nouveau patient, de contenu clinique, de chapitre complet,
d'activité de laboratoire ou de verdict de jeu dans ce chantier.
Le prototype à deux pièces sert à éprouver le socle technique ; les
20 parcours PAT001 restent à exécuter dans le futur jeu.

- D04.00 : validé.
- D04.01 : banc d'essai isolé dans `tests/manual/`, sept tests de logique
  réussis dans `tests/unit/save-access.test.mjs`. Le
  [protocole d'essai](../guides/essai-sauvegarde.md) décrit les opérations
  et les limites. Les journaux de Guillaume confirment sous Edge et
  Chrome création, révision 2, refus de collision, renommage et relecture
  du même fichier. Firefox affiche le diagnostic d'indisponibilité prévu,
  sans secours. Les versions exactes, le support, la portabilité interposte
  et les interruptions restent à documenter ou tester. Aucun fichier de
  partie réel ni réglage de navigateur modifié par l'assistant.
- D04.02 : [modèle de partie et contrat de versions](../architecture/etat-partie.md)
  validés par Guillaume.
- D04.03 : [format et protection](../architecture/format-sauvegarde.md)
  définis ; Guillaume accepte la limite d'une clé distribuée avec le
  jeu. SaveCodec utilise AES-GCM via Web Crypto et une configuration
  de format versionnée. Neuf tests fonctionnels réussis, sans écriture
  de partie réelle. Le validateur GameState est raccordé à D04.04 et
  les flux de fichier sont coordonnés à D04.05 ; l'interface reste à venir.
- D04.04 : GameState, EventBus et validation commune implémentés,
  indépendants de Phaser et du DOM. Copie interne, événements groupés,
  dédoublonnage, protections d'identité et d'acquisitions, lecture seule
  après fin technique. Treize tests du socle et neuf du codec réussis.
  L'instantané complet est validé à travers le codec chiffré.
  Aucun raccordement aux scènes ni écriture de fichier de partie.
- D04.05 : [gestionnaire de sauvegarde](../architecture/gestion-sauvegarde.md)
  implémenté ; écritures sérialisées, relecture vérifiée, permissions,
  conflits, réessais sans effets rejoués, lecture seule et fermeture.
  Douze tests du gestionnaire réussis, soit 34 avec le socle et le codec.
  Fichiers simulés en mémoire : aucun raccordement aux menus ni essai
  réel du gestionnaire sur disque à cette étape.
- D04.06 : [menu, groupe et création](../guides/creation-partie.md)
  implémentés. Première écriture chiffrée vérifiée avant exploration,
  patient non attribué, formulaire conservé après annulation, collision
  de nom résolue sans écrasement et réessai du même fichier. Onze tests
  du service et du parcours réussis. Guillaume confirme l'essai local ;
  le bouton Charger reste désactivé comme prévu jusqu'à D04.08.
- D04.07 : [confirmation du patient et renommage](../guides/confirmation-patient.md)
  implémentés au QG provisoire. Choix explicite PAT001 intermédiaire,
  événement unique, copie vérifiée puis retrait de Debut, sans changer
  la date initiale. Conflits et échecs conservent les fichiers et le
  choix verrouillé ; réessai sans effets dupliqués. Onze tests dédiés
  réussis. Guillaume confirme l'essai local de la sélection et du renommage.
- D04.08 : [chargement et reprise](../guides/chargement-partie.md)
  implémentés. Résumé avant ouverture, validation stricte, autorisation
  explicite, contrôle du fichier inchangé et initialisation sans réécriture.
  Reprise au lieu connu, accueil en repli et base de consultation sans
  écriture pour les parties terminées. Douze tests dédiés réussis avec
  fichiers simulés ; Guillaume confirme l'essai local de reprise.
  Les obligations de progression futures sont refusées jusqu'à D04.09.
- D04.09 : [parcours technique](../architecture/progression-technique.md)
  et changement de version validés par Guillaume. Implémentation de
  l'objectif unique, des droits, des missions successives, de la note
  factice, des dialogues et de la transition obligatoires, puis de la
  fin technique. Treize tests dédiés réussis ; 95 tests au total.
  Versions : jeu 0.2.0, socle PROTO_D04 v2, PAT001 v6 inchangé.
  Anciennes sauvegardes refusées sans conversion. Guillaume confirme l'essai local.
- D04.10 : [interfaces communes](../guides/interfaces-communes.md)
  implémentées : HUD à quatre zones, objectif et notification, aide
  contextuelle sans effet de partie, commandes techniques, confort en
  mémoire, état passif de sauvegarde et retour menu attendant les flux.
  Aide et sortie disponibles dans les obligations, sans seconde modale.
  Onze tests dédiés réussis ; 106 tests au total. Guillaume confirme le
  fonctionnement local. À sa demande : plein écran uniquement dans le
  HUD, son uniquement dans les paramètres. Les archives restent à D04.11.
- D04.11 : [lecteur, inventaire et journal](../guides/archives-ressources.md)
  implémentés. Acquis seuls, catégories progressives, séquences connues,
  liens vers un lecteur partagé, retour à la même entrée, première
  consultation enregistrée une seule fois et notification d'acquisition
  transitoire. Accès pendant les obligations sans les valider. Dix tests
  dédiés réussis ; 116 tests au total. Guillaume confirme l'essai local.
  La note reste facultative ; aucune modification des exports D02.
- D04.12 : [consultation après la fin technique](../guides/consultation-fin.md)
  raccordée au journal, à l'inventaire et au lecteur partagés. Accès
  après dernière écriture confirmée seulement, sans action d'aventure
  ni modification d'une note non lue avant la fin. Même accès après
  chargement d'un fichier terminé. Cinq tests dédiés réussis ; 121 tests
  au total. Guillaume confirme l'essai local.
- D04.13 : [contrôle de régression et bilan](D04_verifications.md)
  terminés. 121 tests réussis, données D02 identiques à la reconversion
  en mémoire, validation des sept exports et génération Jekyll réussies.
  Correction de publication : AGENTS.md explicitement exclu. Critères
  GDD et essais restants sur supports/postes réels consignés.
- D04.14 : [clôture technique documentée](D04_cloture.md). Acquis,
  versions, validations et limites consignés. Aucun chantier suivant
  commencé, aucun commit ni push effectué par l'assistant.
- Création de sauvegarde raccordée au jeu ; aucun commit ni push.
