# D04.14 — Clôture technique du socle progression et reprise

## 1. Statut

Le chantier D04 est clôturé techniquement dans son périmètre de prototype.
Le parcours et les décisions structurantes ont été validés par Guillaume,
qui a confirmé le fonctionnement local des étapes successives. Le
[contrôle D04.13](D04_verifications.md) constitue le bilan de vérification.

Cette clôture porte sur le lot L2 du GDD_03 : un état unique, une
progression persistante et une reprise entre séances, avec les interfaces
communes nécessaires. Elle ne vaut pas validation d'un parcours clinique
complet ni recette de déploiement sur les postes du collège.

## 2. Acquis livrés

1. Création d'un groupe fictif et d'un fichier externe Debut avant toute
   exploration ; collisions refusées ou nom distinct sans écrasement.
2. État de partie indépendant de Phaser, événements groupés et
   acquisitions définitives appliquées une seule fois.
3. Format `.drmaison` versionné, validation stricte et sauvegarde
   événementielle : un flux à la fois, fermeture et relecture avant
   annonce de réussite, état conservé en mémoire après une erreur.
4. Confirmation définitive de PAT001 intermédiaire au QG et remplacement
   de Debut par PAT001 par copie vérifiée puis retrait, en conservant
   l'identité et la date initiales.
5. Chargement avec résumé, contrôle des versions et du fichier inchangé,
   permission avant reprise et arrivée à un point prédéfini. Les
   dialogues et transitions obligatoires non acquittés sont rétablis.
6. Parcours technique séquentiel : accueil, droit d'accès au QG,
   attribution du cas, transition, acquisition d'une note factice et
   conclusion. Un objectif actif ; les étapes futures restent masquées.
7. HUD, aide sur demande sans historique, état passif de sauvegarde,
   confort hors fichier et retour menu attendant les écritures existantes.
   Choix de Guillaume : plein écran dans le HUD, son dans les paramètres.
8. Inventaire des acquis, journal par séquence, lecteur textuel partagé
   et première consultation enregistrée une seule fois. La lecture de
   la note reste facultative ; les archives ne valident pas l'obligation
   depuis laquelle elles sont ouvertes.
9. Après fin confirmée, consultation du bilan technique et des archives,
   sans action d'aventure ni écriture, y compris au rechargement d'un
   fichier terminé et à la lecture d'une note jusque-là non consultée.

## 3. Versions et données conservées

| Élément | Version ou règle de clôture |
|---|---|
| Jeu | 0.2.0 |
| Format de sauvegarde | 1.0 |
| Référentiels | 1.0 |
| Socle avant attribution du patient | PROTO_D04 v2 |
| Cas confirmé | PAT001 v6, difficulté intermédiaire |
| Ressource technique | Note d'essai textuelle v1, sans donnée clinique |
| Anciennes parties 0.1.0 | Refusées sans conversion ni modification |
| Parties 0.2.0 du chantier | Compatibles avec le socle de clôture |

Les trois classeurs de référence et les sept exports D02 n'ont pas été
modifiés par D04. Le contrôle final retrouve les empreintes attendues
et les exports identiques octet pour octet à la reconversion en mémoire.
Les GDD restent les documents d'arbitrage, sans réécriture rétroactive.

## 4. Validation et état du dépôt

- 121 tests automatisés réussis, avec leurs périmètres et limites détaillés
  dans le [bilan D04.13](D04_verifications.md).
- Sept exports valides ; 17/17 verdicts vérifiés sur les données et
  20 spécifications de parcours contrôlées, sans exécution clinique dans le jeu.
- Génération Jekyll réussie, modules et ressources générés identiques
  aux sources, imports et liens documentaires valides.
- GDD, outils, tests, documentation interne, environnement Python,
  sauvegardes et AGENTS.md exclus de la sortie du site.
- Fonctionnement local confirmé par Guillaume ; essais natifs initiaux
  sous Edge/Chrome documentés. Les tests de logique utilisent des fichiers
  et un DOM simulés, sans garantie déduite sur un stockage réel.

Le travail reste présent dans le dossier partagé, avec des fichiers
modifiés et nouveaux. Cette clôture ne réalise aucun commit, push,
changement de branche ou déploiement distant. L'exclusion ajoutée dans
`_config.yml` nécessite de redémarrer un serveur Jekyll déjà lancé pour
qu'il relise cette configuration.

## 5. Limites et travaux non absorbés par la clôture

Les essais sur les postes, supports et dossiers réseau du collège
restent à réaliser : versions exactes des navigateurs, portabilité,
permissions, interruptions et comportement en cas de perte de connexion.
La copie puis le retrait ne constituent pas une opération atomique
globale ; une interruption peut laisser deux fichiers sans nettoyage
automatique après rechargement. La limite de la clé distribuée avec
l'application, déjà acceptée, reste celle du contrat D04.03.

Le contenu demeure technique : deux pièces provisoires, une note et
une fin sans verdict médical. Les chapitres pédagogiques C1–C8, le
prologue définitif, les activités, les décisions scientifiques, les
résultats médicaux et les 20 parcours PAT001 restent à développer ou
éprouver dans leur chantier. La navigation rapide, la grande carte,
les médias documentaires et la recette scolaire ne sont pas déclarés livrés.

## 6. Références de reprise

- [Cadrage, arbitrages et suivi D04](D04_progression_reprise.md)
- [Vérifications et critères GDD](D04_verifications.md)
- [État de partie](../architecture/etat-partie.md)
- [Format de sauvegarde](../architecture/format-sauvegarde.md)
- [Gestionnaire de sauvegarde](../architecture/gestion-sauvegarde.md)
- [Parcours technique](../architecture/progression-technique.md)
- [Création](../guides/creation-partie.md), [confirmation du patient](../guides/confirmation-patient.md)
  et [chargement](../guides/chargement-partie.md)
- [Interfaces communes](../guides/interfaces-communes.md), [archives](../guides/archives-ressources.md)
  et [consultation finale](../guides/consultation-fin.md)

Le chantier suivant reste à cadrer avec Guillaume avant toute nouvelle
implémentation. D04.14 n'anticipe pas son contenu ni ses décisions.
