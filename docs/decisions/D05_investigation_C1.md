# D05 — Première investigation jouable : C1

## 1. D05.00 — Cadrage

Périmètre C1 validé par Guillaume pendant la reprise après D04.
Le chantier couvre le premier incrément du lot L3 du GDD_03 section 6,
sans prétendre réaliser à lui seul le cas complet jusqu'au verdict.
Le code de chantier D05 ne désigne pas le groupe conceptuel de données
de vaccination nommé D05 dans le GDD.

Références : GDD_00 section 4.1 (C1), GDD_01 matrice pédagogique,
GDD_03 M01 à M04, GDD_05 MC04, MC05 et MC08. Les arbitrages récents
D02, notamment les données abstraites EXP/TRT et PAT001 v6, restent
prioritaires sur les formulations anciennes du corpus GDD.

## 2. Résultat attendu

Pour PAT001 intermédiaire, donner accès aux informations du dossier,
aux observations et mesures prévues, à l'interrogatoire et à
l'encyclopédie. Le groupe peut choisir trois hypothèses distinctes
conformes au contrôle interne du cas. La sélection validée devient
définitive, est conservée à la reprise et conduit à l'écran de transition
C1 vers C2 prévu par le GDD.

Les graphismes restent provisoires. L'entrée technique existante peut
servir de support, sans la présenter comme le prologue pédagogique
définitif. La note et la conclusion techniques D04 ne constituent pas
des étapes de C1.

Le prototype s'arrête sur la transition vers C2, avec archives et retour
menu disponibles. Il ne simule pas C2, ne saute pas de chapitre et ne
marque pas le cas comme terminé. Il ne produit pas de verdict médical.

## 3. Règles déjà fixées par le GDD

1. Dossier attribué au choix du patient, première consultation physique
   dans la chambre, puis consultation possible dans l'inventaire et au QG.
   L'attribution et la première ouverture restent deux faits distincts.
2. Actions Observer, Lire, Mesurer et Interroger distinctes ; les valeurs
   viennent des données fixes du cas, sans nouvelle valeur à chaque clic.
3. Questions consultables librement, réponses et sujets déjà abordés
   conservés, sans recopier l'échange complet dans le journal.
4. Encyclopédie découverte en bibliothèque ; guide des analyses découvert
   au laboratoire. Ensuite disponibles dans Livres médicaux et au QG,
   sans permettre de lancer les analyses de C5.
5. Quarante maladies : index alphabétique et recherche par nom, sans
   filtre par symptôme, suggestion, classement de compatibilité ou favori.
6. Trois maladies distinctes, toutes plausibles et comprenant la vraie.
   Contrôle interne au moment d'une validation explicite ; refus global,
   sans révéler l'erreur par maladie. Sélection conservée après refus,
   tentatives gratuites et illimitées, aucune correction du raisonnement.
7. Aide C1 unique sur demande. L'interprétation et la justification
   demeurent sur papier ; aucun questionnaire ni barème à produire ici.
8. Effets définitifs groupés et sauvegardés une seule fois ; brouillons
   hors fichier, reprise des obligations sans perte ni doublon.

Les conditions détaillées de mission qui ne sont pas explicitement
fixées par ces règles seront arrêtées à D05.02, avant programmation.

## 4. Découpage retenu pour avancer progressivement

| Étape | Travail | Critère de sortie |
|---|---|---|
| D05.00 | Cadrage C1 | Périmètre délimité et validé |
| D05.01 | Audit des données et du socle | Sources disponibles, raccordements et limites identifiés |
| D05.02 | Contrat du scénario C1 | Missions, acquisitions, règles d'ouverture, raccordements et versions arrêtés |
| D05.03 | État persistant et progression | Contrôles C1 et reprise testés hors rendu, sans migration silencieuse |
| D05.04 | Lieux et accès | Chambre, bibliothèque et accès documentaire au laboratoire, décors minimaux |
| D05.05 | Dossier et examen initial | Informations fixes, provenance et première consultation physique |
| D05.06 | Interrogatoire | Questions libres, réponses et acquisitions sans doublon |
| D05.07 | Encyclopédie et guide | Corpus commun, recherche autorisée et accès après découverte |
| D05.08 | Hypothèses | Sélection, refus global, verrouillage et tests de contrôle |
| D05.09 | Transition et reprise | C1 achevé, C2 annoncé sans fausse activité disponible |
| D05.10 | Vérifications et clôture | Régressions, essai local, documentation et limites consignés |

## 5. Données et architecture

Les trois classeurs sont les sources de référence. Les JSON D02 sont
consommés sans modification manuelle. L'[audit D05.01](D05_C1_audit.md)
identifie ce qui est déjà disponible et ce qui relève du scénario.

Le socle D04 apporte les événements, les fichiers externes et les
interfaces communes. Ses contrôles de progression, le catalogue de
ressources et le bloc de décisions sont toutefois limités au parcours
technique : ils doivent être étendus explicitement, pas contournés.

Le contrat des versions sera fixé avant toute sauvegarde C1. Une partie
du parcours technique D04 ne sera pas transformée silencieusement en
partie clinique. Aucun changement de version n'est appliqué au stade
du présent cadrage et de l'audit.

## 6. Hors périmètre

Pas de nouveau patient, de protocole réel, de laboratoire jouable,
de traitements ou de signatures biologiques réels. Pas d'activité C2,
de collecte C3, de vaccination C4, d'analyses C5–C7, de mission C8 ni
de verdict final. Les visuels définitifs et la recette scolaire ne
sont pas absorbés dans ce chantier.

## 7. Suivi

- D05.00 : périmètre C1 validé par Guillaume.
- D05.01 : [audit initial réalisé](D05_C1_audit.md), raccordements et
  conditions pédagogiques validés par Guillaume.
- D05.02 : [contrat technique](../architecture/contrat-c1.md), structure
  persistante et versions validés par Guillaume.
- D05.03 : socle C1 implémenté hors rendu, profil 0.3.0/1.1, acquisitions,
  décisions, contrôle des hypothèses et reprise. 21 tests dédiés réussis,
  142 au total. La configuration visible reste D04 0.2.0 jusqu'au
  raccordement des contrôleurs et interfaces C1. Aucun fichier existant
  de partie n'est converti.
- D05.04 : [lieux et accès](../guides/lieux-c1.md) raccordés au menu
  C1 actif 0.3.0/1.1, cinq pièces techniques, portes conditionnelles,
  confirmation et reprise. Dix tests dédiés réussis ; 152 au total.
  Essai local du rendu et des déplacements à confirmer. Les interfaces
  cliniques ne sont pas encore raccordées et n'accordent aucun acquis.
- D05.05 à D05.10 : non commencés.
- Aucun changement du code jouable, des classeurs ou des exports dans
  ces deux premières étapes. Le commit et le push D04 sont effectués
  par Guillaume ; l'assistant n'effectue aucune opération Git d'écriture.
