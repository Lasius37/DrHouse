# D05.01 — Audit initial des données pour C1

## 1. Périmètre

Lecture des GDD et de la documentation technique, inspection des JSON
D02 et des modules D04. Aucun changement des classeurs, exports ou
modules du jeu n'a été effectué pour cet audit.

Le [cadrage D05](D05_investigation_C1.md) limite l'incrément à C1.
Les données sont déjà validées à D04.13 ; le présent contrôle examine
leur emploi dans les interfaces et la progression C1, sans recalcul
ni invention de contenu médical.

## 2. Données directement disponibles

| Source | Données C1 disponibles | Conséquence pour l'interface |
|---|---|---|
| `data/patients/PAT001/case.json`, `profile` | 15 champs d'identité fictive, présentation, admission et antécédents | Présentation du dossier par rubriques, sans diagnostic ajouté |
| Même fichier, `incompatibilities` | Une incompatibilité connue, avec texte de dossier fourni | Employer le texte fictif fourni, sans le transformer en règle thérapeutique réelle |
| Même fichier, `manifestations` | 18 manifestations fixes : 2 à lire, 5 à observer, 5 à recueillir par interrogatoire, 6 à mesurer | Séparer les actions et leur provenance ; pas de mesures aléatoires |
| Même fichier, `interview` | 5 questions et leurs réponses | Présenter les textes fournis, dans un ordre libre |
| Même fichier, `hints` | Une aide C1 intermédiaire pour les hypothèses, AID001 | Aide sur demande, sans catalogue futur |
| `data/encyclopedia/catalog.json` | 40 maladies, 88 manifestations, relations maladie–manifestation, sources | Fiches communes et fréquence qualitative, sans score de compatibilité |
| `data/references/catalog.json` | Manifestations complémentaires, unités, types, neuf analyses documentées | Résoudre les manifestations du cas et préparer le guide documentaire |
| `data/patients/PAT001/internal.json` | Nombre d'hypothèses, quatre annotations de maladies dont trois recevables en C1, vraie maladie interne | Contrôle de validation, jamais filtre ou indication à l'élève |

Les 18 identifiants de manifestation se résolvent tous en réunissant
le catalogue encyclopédique et les manifestations des référentiels.
Les valeurs sont de types booléen (11), entier (5), décimal (1) et
texte (1). Une valeur `false` est une information valide, pas une
valeur manquante à supprimer de l'affichage.

L'encyclopédie dispose notamment de description, répartition, incubation,
facteurs de risque, noms et synonymes. Ses relations portent les quatre
fréquences `frequent`, `infrequent`, `rare`, `unspecified` : cette dernière
signifie non précisée, sans assimilation à une fréquence faible.

Les hypothèses doivent être choisies dans les 40 maladies. La liste
interne des maladies recevables ne doit pas servir à restreindre ce
sélecteur, trier les fiches ou suggérer la bonne combinaison.

## 3. Raccordement absent des exports : questions vers manifestations

Chaque manifestation du cas indique son mode d'acquisition, mais les
cinq entrées d'interrogatoire ne contiennent que `question` et `answer`.
Il n'existe pas de relation structurée INT → SYM. Le même nombre
d'entrées ne justifie pas un appariement par ordre ou par position.

Raccordement de scénario validé par Guillaume :

| Question | Manifestations proposées | Observation |
|---|---|---|
| INT001 — Que ressentez-vous ? | SYM04 Frissons, SYM06 Malaise général, SYM30 Fatigue | Rattachement de Malaise général à cette réponse validé par Guillaume |
| INT002 — Avez-vous mal quelque part ? | SYM05 Douleur thoracique | La réponse et le détail documentaire décrivent la même douleur |
| INT003 — Avez-vous du mal à respirer ? | SYM03 Essoufflement | La réponse et le détail évoquent l'effort |
| INT004 — Depuis combien de temps êtes-vous malade ? | Aucun identifiant supplémentaire proposé | Conserver la réponse ; ne pas créer un nouveau champ clinique ni acquérir un signe d'un autre mode par déduction |
| INT005 — Avez-vous d'autres symptômes ? | Aucun identifiant supplémentaire proposé | Conserver la réponse ; ne pas convertir cette phrase en absence de toutes les autres manifestations |

Le raccordement devra être explicite dans les données du scénario et
testé. Aucun rapprochement de texte ou raisonnement médical automatique
ne sera effectué à l'exécution. Il ne modifie pas les valeurs des
manifestations, les réponses ou les classeurs.

## 4. Conditions pédagogiques validées

Le GDD impose le contrôle des trois hypothèses et la disponibilité des
preuves. Il ne fixe pas ici une obligation d'épuiser tous les sujets
de l'interrogatoire avant de proposer les hypothèses.

Conditions retenues avec Guillaume pour le contrat C1 :

1. Première consultation physique du dossier requise en chambre ;
   observation et mesure acquièrent leurs informations distinctement.
2. Découverte physique de l'encyclopédie et du guide requise ; pas
   d'obligation de consulter individuellement les 40 fiches.
3. Questions librement consultables sans obligation de poser les cinq
   questions avant validation. Les faits non encore recueillis restent
   indisponibles dans le dossier, sans être complétés automatiquement.
4. Validation explicite de trois maladies distinctes selon les règles
   internes du cas, sans contrôler la justification sur papier.

Ces conditions et le rattachement ci-dessus sont validés avant leur
implémentation. Aucune durée minimale,
questionnaire de compréhension ou sanction pédagogique n'est ajouté.

## 5. Adaptations nécessaires du socle

- `assets/js/core/stateValidation.js` accepte actuellement un bloc
  `decisions` vide et seulement la fin technique : définir le contrat
  des décisions C1 et des acquisitions du dossier avant extension.
- `assets/js/systems/ProgressionSystem.js` contrôle une séquence
  technique finie : introduire les objectifs et événements C1 sans
  désactiver les vérifications de cohérence.
- `assets/js/systems/ResourceSystem.js` et `assets/js/config/resources.js`
  ne connaissent que la note D04 et le droit QG : définir les ressources
  issues des données et la première consultation physique du dossier.
- `assets/js/ui/ArchiveViews.js` présente actuellement le texte et les
  catégories acquises : compléter le dossier thématique, les fiches,
  les liens documentaires et la recherche autorisée.
- `assets/js/scenes/HospitalScene.js` contient deux pièces techniques :
  prévoir les lieux d'acquisition C1 avec des graphismes provisoires,
  plutôt que rendre tous les documents accessibles depuis l'accueil.
- La transition C1 → C2 reste en cours de partie : elle ne doit pas
  emprunter la fin `technicalCompletion` de D04 ni ouvrir un faux verdict.

Le contrat et les versions seront définis à D05.02 avant toute nouvelle
sauvegarde. Aucun choix n'est appliqué implicitement à une partie D04.

## 6. Conclusion de l'audit initial

Les données de référence nécessaires au noyau C1 sont présentes. Aucun
identifiant de manifestation du cas ne manque dans les deux catalogues
réunis. Les points ouverts sont des raccordements de scénario et des
conditions pédagogiques, pas un motif pour réécrire les JSON D02.

Le code et les sources D04 restent inchangés. Les sections 3 et 4 ont
été validées par Guillaume. Le [contrat D05.02](../architecture/contrat-c1.md)
formalise leur implémentation et les nouvelles versions validées par Guillaume.
