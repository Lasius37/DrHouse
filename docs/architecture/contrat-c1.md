# D05.02 — Contrat du scénario C1 et de sa sauvegarde

Statut : raccordements, conditions pédagogiques, contrat technique et
versions validés par Guillaume. Le socle est implémenté hors rendu à
D05.03 ; le raccordement des lieux et interfaces reste aux étapes suivantes.

Références : [cadrage D05](../decisions/D05_investigation_C1.md),
[audit C1](../decisions/D05_C1_audit.md),
[état de partie D04](etat-partie.md) et GDD_05 MC04, MC05, MC08.

## 1. Entrée et objectifs

L'accueil technique sert encore d'entrée provisoire. Il ne devient pas
le prologue pédagogique définitif. Après le dialogue d'accueil, le
groupe rejoint le QG et confirme PAT001 intermédiaire. Le dossier est
alors attribué ; la transition mène à C1, sans note ni conclusion D04.

| Chapitre | Mission | Objectif actif | Condition de validation |
|---|---|---|---|
| P | Prise en main | Terminer le dialogue d'accueil | Dialogue achevé une fois ; accès QG acquis |
| P | Attribution du cas | Confirmer PAT001 au QG | Choix explicite, sauvegarde et renommage vérifiés |
| C1 | Premier dossier | Consulter le dossier en chambre | Première ouverture physique du dossier |
| C1 | Ressources de référence | Consulter les ouvrages de référence | Encyclopédie découverte et ouverte en bibliothèque, guide découvert et ouvert au laboratoire ; ordre libre |
| C1 | Formuler des hypothèses | Valider trois hypothèses au QG | Trois maladies distinctes respectant le contrôle interne du cas |
| C1 | Formuler des hypothèses | Écouter la conclusion de Dr Maison | Échange obligatoire achevé, sans nouvelle réponse scientifique |

Un seul objectif actif. Les missions futures restent masquées. Après
la première consultation du dossier, les accès documentaires de la
bibliothèque et du laboratoire deviennent disponibles. Le laboratoire
ne propose aucune réalisation d'analyse dans D05.

Observer, Mesurer et Interroger sont des actions distinctes disponibles
en chambre pendant C1, sans obligation d'épuiser les questions ni de
collecter toutes les manifestations avant de valider les hypothèses.
Ces consultations restent possibles après les premiers objectifs,
tant que la conclusion de C1 n'a pas été déclenchée.

## 2. Ressources et première ouverture physique

| Identifiant de scénario | Attribution | Première ouverture | Après cette ouverture |
|---|---|---|---|
| `PAT001_DOSSIER` | Confirmation du patient | Chambre, action Lire | Inventaire et ordinateur du QG |
| `ENCYCLOPEDIA` | Découverte du livre | Bibliothèque | Livres médicaux et ordinateur du QG |
| `ANALYSIS_GUIDE` | Découverte du guide | Laboratoire documentaire | Livres médicaux et ordinateur du QG |

Une ressource attribuée n'est pas nécessairement consultée. Avant la
première ouverture du dossier en chambre, l'inventaire peut signaler
son attribution, mais ne révèle pas son contenu clinique et ne permet
pas de contourner cette visite. La fiche de choix conserve seulement
les informations de présentation déjà prévues.

La découverte et l'ouverture initiale d'un ouvrage peuvent être les
effets groupés d'une même interaction physique. Aucun délai minimal
n'est imposé. La consultation des ouvrages n'oblige pas à ouvrir les
40 fiches maladie. Les lectures ultérieures ne créent pas un nouvel
événement par utilisation.

Les fiches de maladie sont des vues du livre acquis, pas 40 nouvelles
ressources à acquérir. Recherche par nom, casse et accents normalisés ;
aucune recherche clinique, suggestion ou mise en avant de compatibilité.
Les relations, fréquences et références documentaires viennent des
exports D02. Les données internes du cas ne servent jamais à ordonner
ou filtrer les propositions affichées aux élèves.

## 3. Informations du patient

Les valeurs viennent de PAT001 v6. Seuls les identifiants des faits
acquis sont sauvegardés ; les valeurs fixes sont résolues dans cette
version du corpus. Aucun résultat expérimental n'est recalculé ou
fabriqué dans C1.

| Action | Identifiants de manifestation acquis |
|---|---|
| Lire le dossier pour la première fois | SYM01, SYM98 |
| Observer le patient | SYM02, SYM94, SYM95, SYM96, SYM97 |
| Mesurer | SYM18, SYM89, SYM90, SYM91, SYM92, SYM93 |
| Question INT001 | SYM04, SYM06, SYM30 |
| Question INT002 | SYM05 |
| Question INT003 | SYM03 |
| Questions INT004 et INT005 | Aucun identifiant supplémentaire |

Ces groupes couvrent exactement les 18 manifestations du cas, sans
chevauchement. Le raccordement de SYM06 à INT001 a été validé par
Guillaume. INT004 et INT005 sont conservées comme sujets consultés ;
elles ne fabriquent ni champ clinique supplémentaire ni absence de
signes non encore recueillis.

Une manifestation non acquise n'est pas affichée comme une absence.
Une manifestation acquise de valeur `false` est affichée comme une
information négative explicitement recueillie. Les unités, noms et
types sont résolus dans les deux catalogues existants. La provenance
Lire / Observer / Mesurer / Interrogatoire est conservée par les
règles d'acquisition et les identifiants d'événements.

Les rubriques fixes de profil et l'allergie fictive connue utilisent
les textes fournis, après l'ouverture physique du dossier. Aucune
interprétation thérapeutique nouvelle n'est déduite des identifiants TRT.

## 4. Extension de l'état persistant

Les blocs D04 existants sont conservés. Deux changements de contrat :

```json
{
  "patientRecord": {
    "manifestationIds": [],
    "interviewTopicIds": []
  },
  "decisions": {
    "hypotheses": null
  }
}
```

`patientRecord` est un nouveau bloc racine obligatoire. Avant attribution
du patient, ses deux listes sont vides. Elles contiennent ensuite des
identifiants uniques de manifestations du cas ou des sujets INT001 à
INT005. Une acquisition définitive ne peut pas être retirée.

`decisions.hypotheses` reste `null` jusqu'à validation. Après validation,
il contient exactement un objet `{ diseaseIds: [...] }` avec trois IDs
distincts présents dans le catalogue. Le choix devient immuable ; son
contenu doit respecter les règles internes de PAT001, sans enregistrer
la vérité ou une correction dans le dossier affiché.

Le brouillon du sélecteur reste dans la session. Un refus le conserve
pendant cette session, sans révision ni journalisation d'échec. Il n'est
pas restauré après rechargement du fichier.

`acquisitions.resourceIds`, `consultedResourceIds`, `journal` et
`appliedEventIds` restent les supports des ressources, premières
consultations, résumés et événements. Le journal ne recopie ni le dossier
entier ni les réponses complètes ; les décisions validées sont nommées
et les consultations liées aux acquis.

`results` reste vide, `medicalTime.consumedHours` reste à zéro,
`medicalTime.frozenHours` et `outcome` restent `null`. Les observations,
mesures fixes, lectures et interrogatoires ne consomment pas de temps médical.

## 5. Événements et contrôle de cohérence

| Événement logique | Effets groupés |
|---|---|
| Confirmation PAT001 | Patient et version verrouillés, dossier attribué, accès et entrée de journal |
| Première lecture physique du dossier | Consultation, deux manifestations de lecture, journal et objectif accompli |
| Observer / Mesurer | Groupe de manifestations du mode, provenance et résumé unique |
| Première question INT | Sujet consulté, groupe de manifestations associé et résumé unique |
| Découverte et ouverture d'un ouvrage | Ressource et consultation acquises, journal et éventuelle fin de mission |
| Validation des trois hypothèses | Décision irréversible, objectif accompli, objectif de conclusion actif et dialogue obligatoire en attente |
| Conclusion C1 achevée | Objectif de conclusion et dernière mission accomplis, fin C1 et transition C1 vers C2 en attente |

Les IDs d'événement sont stables et fondés sur l'action, la ressource
ou le sujet. Une répétition consulte les acquis sans coût, nouvelle
révision ou nouvelle entrée. Les contrôles portent sur les références,
les lieux, les droits et la progression, avant toute modification.

Le refus des hypothèses est global : pas de détail par maladie, de
correction individualisée, de variation de couleur révélatrice ou
de suppression des choix. Les règles combinatoires seront testées sur
les ensembles de trois maladies du catalogue, avec doublons et tailles
invalides contrôlés séparément. L'aide AID001 reste demandée par le groupe.

Les mises à jour cohérentes passent par une seule transaction GameState.
Le gestionnaire de fichier attend une révision validée, puis confirme
son écriture. Un réessai de sauvegarde ne rejoue pas l'acquisition.

## 6. Conclusion et frontière du chantier

Après validation des hypothèses, un objectif de conclusion dédié devient
actif jusqu'à l'échange obligatoire avec Dr Maison ; il ne demande
aucune nouvelle réponse scientifique ni validation du travail papier.
L'échange reprend depuis son début s'il est interrompu. Ses effets
terminent C1 et enregistrent :

```json
{
  "metadata": { "status": "inProgress" },
  "progression": {
    "chapterId": "C1",
    "missionId": null,
    "objectiveId": null,
    "pendingDialogueId": null,
    "pendingTransition": { "fromChapterId": "C1", "toChapterId": "C2" }
  },
  "outcome": null
}
```

Extrait de structure uniquement : les autres champs persistants ne
sont pas supprimés. C1 figure alors dans les chapitres accomplis.

L'écran intermédiaire annonce que C2 n'est pas disponible dans ce
prototype. Archives et retour menu restent utilisables. Il ne propose
pas de Continuer actif qui entrerait dans une scène absente. La
transition reste non acquittée dans le fichier, sans statut `completed`,
fin `technicalCompletion` ou verdict médical. Les choix sont conservés
au rechargement et ne sont plus modifiables.

## 7. Versions proposées

| Élément | Proposition D05 | Motif |
|---|---|---|
| Jeu | 0.3.0 | Nouveau parcours et nouvelles règles persistantes |
| Format de sauvegarde | 1.1 | Bloc `patientRecord` et contrat de `decisions` étendus |
| Référentiels | 1.0, inchangé | Corpus D02 identique |
| Scénario avant patient | C1_ENTRY v1 | Entrée provisoire dédiée au parcours C1 |
| Scénario après confirmation | PAT001 v6, inchangé | Cas officiel conservé ; le jeu 0.3.0 distingue les nouvelles parties |

Ces valeurs sont définies ensemble dans `clinicalScenario.js` et
utilisées par le modèle et le codec C1 à D05.03. La configuration du
prototype visible reste temporairement D04 0.2.0 pendant la construction
indépendante du modèle C1 ; sa bascule sera faite au raccordement des
contrôleurs, lieux et écrans. L'enveloppe reste du JSON utilisant le mécanisme établi
SaveCodec ; aucun changement d'algorithme ou de clé n'est proposé.

Les sauvegardes D04 0.2.0 ne seront pas migrées, converties, écrasées
ou supprimées. Le jeu D05 les refusera explicitement ; les tests C1
commenceront avec une nouvelle partie. La version D04 conservée dans
l'historique du dépôt reste le point de référence pour relire ses
propres parties. Aucune compatibilité clinique n'est inventée pour
une ancienne fin technique.

## 8. Fichiers du socle D05.03

- `assets/js/config/clinicalScenario.js` : objectifs, lieux, modes
  d'acquisition et raccordement INT → SYM explicites.
- `assets/js/core/ClinicalGameState.js` : état C1, commandes et projections
  du dossier accessibles après acquisition ; codec et gestionnaire C1.
- `assets/js/core/clinicalStateValidation.js` : données nécessaires,
  versions, structure et cohérence de l'état clinique.
- `assets/js/systems/ClinicalProgressionSystem.js` : effets groupés,
  droits, hypothèses, obligations et frontière C2, indépendants du rendu.
- `assets/js/core/GameState.js` et `stateValidation.js` : noyau partagé,
  contrat de validation injectable et protection des nouvelles acquisitions.
- `assets/js/systems/SaveCodec.js` et `SaveManager.js` : configuration
  et codec injectables, avec leur comportement D04 par défaut conservé.
- `tests/unit/` : contrats, répétitions, refus sans modification,
  références, versions et reprise, indépendamment du rendu.

L'implémentation du dossier, des lieux et des formulaires visibles
reste aux étapes D05.04 à D05.09. Aucune source médicale, aucun export
ni fichier de partie existant n'est réécrit.

## 9. D05.03 — Vérification hors rendu

Les 21 tests de `tests/unit/clinical-state.test.mjs` portent sur : état
initial, entrée et accès, attribution sans révélation, lecture physique,
informations distinctes et valeurs négatives, interrogation, documentation
dans les deux ordres, refus global et choix irréversible, fin C1 sans
fin de partie, incohérences, détachement des données et reprises.

Le contrôle des hypothèses parcourt les 9 880 triplets distincts des
40 maladies ; pour les données PAT001, seul le triplet des trois
maladies recevables est accepté. Les tailles incorrectes, doublons et
identifiants inconnus sont contrôlés séparément. Ce contrôle ne produit
aucune suggestion ni correction individuelle dans l'interface.

Le codec et le gestionnaire communs sont utilisés avec le profil C1 :
aller-retour 1.1, refus réciproque avec 1.0, renommage, erreurs d'écriture,
réessai et initialisation sans réécriture. La vérification de la trace
enregistrée contrôle la cohérence sans modifier l'état chargé.

Les données sont détachées et figées à la construction du modèle. La
sauvegarde référence les faits acquis par leurs identifiants ; les
lectures du dossier ne donnent ni vérité interne ni réponse encore
non recueillie. Une fixture de test en mémoire vérifie explicitement
la conservation d'une valeur booléenne `false` ; aucun classeur n'a été
modifié pour fabriquer ce cas.

Les 121 tests antérieurs restent réussis, soit 142 au total. Ces tests
ne constituent pas une exécution de C1 dans le navigateur : les lieux,
le dossier et les formulaires C1 ne sont pas encore raccordés.
