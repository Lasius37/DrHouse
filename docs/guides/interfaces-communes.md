# D04.10 — Interfaces communes du prototype

## 1. HUD et périmètre

Le HUD HTML occupe quatre zones, indépendantes du redimensionnement du
canevas Phaser : objectif actif en haut à gauche ; commandes techniques
et sauvegarde en haut à droite ; mini-carte passive en bas à gauche ;
commandes communes en bas à droite. Il n'ajoute pas de bandeau continu.

L'objectif court ne présente ni titre de mission, ni tâche future,
compteur ou pourcentage. Objectifs ouvre la mission courante, ses objectifs
déjà accomplis et l'objectif actif. À l'activation d'un objectif, une
notification impose Continuer. Elle est dédoublonnée pendant la session ;
à la reprise, seul l'objectif actuellement actif est rappelé. Les anciennes
notifications ne sont pas rejouées et aucun acquittement de présentation
n'est ajouté au fichier de partie.

La mini-carte représente uniquement les pièces connues et la pièce
courante du décor technique. Elle indique la position de l'avatar, sans
chemin recommandé, clic, zoom ou téléportation. Ce schéma ne constitue
pas le plan définitif de l'hôpital.

Hôpital et Aller vers restent désactivés et signalés comme indisponibles.
Depuis D04.11, [Journal, Inventaire et le lecteur](archives-ressources.md)
sont disponibles ; la navigation rapide n'est pas ajoutée dans cette étape. Les
positions finales et les commandes techniques sont présentées directement
dans cet essai ; le dévoilement pédagogique progressif du futur prologue
reste à produire.

## 2. Aide et fenêtres

L'aide est demandée par le groupe, gratuite, répétable et adaptée à
l'objectif courant ou à la transition. Les textes techniques figurent
dans `assets/js/config/technicalScenario.js`. Elle n'enregistre aucun
historique, coût, consultation de ressource ou événement de progression.

Dans l'exploration, ? ouvre une consultation. Dans une obligation ou
une fiche de choix, ? Aide affiche une section de la même fenêtre :
aucune seconde modale, aucun dialogue terminé et aucun choix validé.
Le bouton reste disponible pendant l'attente de sortie au menu.

Consultations et paramètres se ferment par Fermer ou Échap. Les obligations
conservent Continuer et interdisent Échap ou le clic extérieur. L'exploration
est suspendue et attend le relâchement des touches avant reprise. La capture
globale Phaser est désactivée pendant une fenêtre HTML afin que les champs
et leurs flèches fonctionnent normalement. L'activation clavier des boutons
du HUD ne déclenche pas l'interaction du monde.

## 3. Sauvegarde et sortie

La disquette passive distingue écriture en cours, réussite confirmée,
changements non enregistrés et erreur, par un symbole et un libellé
accessible, sans dépendre uniquement de la couleur. Son infobulle indique
la dernière réussite. Aucun bouton Sauvegarder ni notification répétitive
de succès n'est ajouté.

Retour au menu est disponible dans les paramètres et les dialogues,
y compris une transition obligatoire. Il attend uniquement le flux déjà
demandé, puis ferme le gestionnaire et retire la session du registre.
Il ne valide pas l'obligation ouverte et ne déclenche aucune écriture
supplémentaire. Une erreur conserve la partie et la fenêtre, avec une
action de réessai explicite ; aucun abandon forcé de l'état en mémoire.

## 4. Confort et icônes

Volume initial du jeu : 70 %, coupure possible. Aucun son n'est ajouté à
cette étape ; les réglages s'appliquent au gestionnaire audio de Phaser.
Le volume du système n'est pas modifié. Les textes HTML proposent
100 %, 125 % ou 150 %, et une réinitialisation remet les valeurs initiales.
Le rappel des commandes reste dans les paramètres.

À la demande de Guillaume après l'essai D04.10, le volume et la coupure
du son sont accessibles uniquement dans les paramètres. Le plein écran
dispose uniquement de son bouton dans le HUD, sans doublon dans les paramètres.

Le plein écran est demandé depuis son bouton volontaire. Le sélecteur
de fichier reste prioritaire au démarrage : aucune tentative automatique
concurrente de plein écran n'est ajoutée à sa demande d'autorisation.
Un refus ne bloque pas la partie. Les réglages de confort persistent
uniquement en mémoire de session, entre les deux pièces, et ne changent
ni les règles ni les versions de sauvegarde 0.2.0.

Dix SVG Bootstrap Icons 1.11.3 sont conservés sans modification dans
`assets/vendor/bootstrap-icons/`, avec leur licence MIT et leur source.
Ils sont servis localement. Les crédits du menu donnent accès à la licence.

## 5. Fichiers et vérification

| Fichier | Responsabilité |
|---|---|
| `assets/js/ui/GameHud.js` | Quatre zones, état passif, mini-carte et commandes |
| `assets/js/ui/CommonPanel.js` | Objectifs, aide, réglages et retour menu |
| `assets/js/ui/ContextHelp.js` | Aide dans la fenêtre déjà ouverte |
| `assets/js/ui/SessionExit.js` | Sortie et réessai depuis une obligation |
| `assets/js/ui/interfaceContent.js` | Présentation du contexte et de la sauvegarde |
| `assets/js/systems/SessionControls.js` | Confort en session, plein écran et fermeture sans nouvelle écriture |
| `assets/js/scenes/HospitalScene.js` | Raccordement aux commandes et aux obligations |
| `assets/css/main.css` | Disposition et taille des interfaces HTML |
| `tests/unit/common-interfaces.test.mjs` | Onze tests avec DOM et fichiers simulés |

Les tests contrôlent le contenu masqué, les indicateurs, l'absence
d'écriture pour les aides/réglages, les sorties différées, les échecs,
le clavier et le nettoyage des abonnements. Ils ne reproduisent pas
le rendu, le plein écran natif ou les supports de stockage réels.

### Essai local à confirmer dans Edge ou Chrome

1. Reprendre une partie 0.2.0 ou en créer une. Vérifier la notification
   d'objectif puis les quatre zones du HUD à 1280 × 720 et 1024 × 768.
2. Ouvrir Objectifs : seule la mission courante est visible. Fermer
   avec Échap ; vérifier l'immobilité pendant la fenêtre et la reprise.
3. Ouvrir plusieurs fois l'aide ; dans un dialogue, utiliser ? Aide
   à la souris puis au clavier. La réplique ne doit pas avancer.
4. Dans Paramètres, tester le volume, la coupure, les textes à 150 %,
   le défilement et la réinitialisation. Vérifier aussi les flèches du
   clavier dans le curseur de volume, sans mouvement de l'avatar.
5. Tester plein écran puis sortie ; depuis D04.11, vérifier aussi Journal
   et Inventaire selon le [protocole des archives](archives-ressources.md).
6. Utiliser Retour au menu pendant un objectif ou une transition,
   puis recharger le même fichier : l'obligation doit rester à acquitter.
7. Pendant un changement définitif, observer la disquette puis sa date
   de réussite. Vérifier l'absence de bouton de sauvegarde manuelle.

Voir le [parcours technique](../architecture/progression-technique.md)
et le [suivi D04](../decisions/D04_progression_reprise.md).
