# Vérifier le prototype d'exploration

## 1. Périmètre et démarrage

Le chantier D03 réalise le lot L1 du GDD : deux pièces techniques,
un avatar, des collisions, une porte et un dialogue. Les graphismes
et répliques sont provisoires. Ce prototype ne constitue pas un
chapitre jouable de PAT001. Le socle D03 initial ne comportait pas de sauvegarde ;
D04 ajoute la persistance du groupe et de la confirmation du patient.

Depuis la racine du projet :

```powershell
bundle exec jekyll serve --livereload
```

Ouvrir `http://127.0.0.1:4000/DrMaison/`. BootScene charge les cinq
fichiers du jeu, puis démarre le menu. Depuis D04.06, créer un groupe
et sa première sauvegarde avant d'entrer dans HospitalScene ; voir le
[guide de création](creation-partie.md). Depuis D04.08, on peut aussi
[charger une partie existante](chargement-partie.md). En cas d'erreur de données,
le diagnostic reste dans BootScene et l'exploration ne démarre pas.

## 2. Commandes

| Action | Commande |
|---|---|
| Se déplacer | Flèches du clavier, quatre directions |
| Changer de pièce | Franchir le passage vert |
| Interagir avec le PNJ | Espace ou clic gauche, à proximité |
| Avancer dans le dialogue | Espace ou Continuer |
| Relire la réplique précédente | Précédent |
| Terminer le dialogue | Terminer le dialogue, ou Espace à la dernière réplique |

Les touches opposées s'annulent ; l'axe horizontal est prioritaire
si deux axes sont pressés. La vitesse est constante, sans diagonale.
Le clic ne déplace jamais l'avatar.

## 3. Parcours de contrôle manuel

Le protocole ci-dessous décrit les contrôles du socle D03. Depuis D04.09,
le dialogue d'accueil est obligatoire avant de franchir le passage vers
le QG, et les interactions accomplies ne rejouent pas leurs effets.
Pour le parcours actuel complet, suivre le
[protocole de progression technique](../architecture/progression-technique.md#7-vérifications-et-essai-local).

1. Après création de la partie, vérifier l'arrivée dans « Accueil —
   pièce 1 », avec l'indication de patient non attribué et l'avatar bleu.
2. Tester les quatre flèches et leur relâchement. Longer les murs et
   contourner le mobilier gris et le PNJ orange, sans les traverser.
3. Franchir le passage vert à droite : arriver dans « QG provisoire — pièce 2 »
   (ancien Bureau du prototype D03).
   Revenir par le passage à gauche. Répéter plusieurs allers-retours :
   pas de rebond automatique ni d'accélération des commandes.
4. Cliquer sur le PNJ à distance : « Rapprochez-vous », sans déplacement
   ni ouverture de dialogue.
5. Se rapprocher : l'indication devient active. Ouvrir le dialogue
   par Espace, puis refaire l'essai par clic gauche.
6. Vérifier les trois répliques, Précédent et Continuer. Maintenir
   Espace : aucune progression automatique. Tester aussi Espace et
   le clic presque simultanément : pas de saut de réplique.
7. Pendant le dialogue, maintenir une flèche : aucun déplacement.
   Échap et clic sur le fond ne ferment pas la fenêtre. La navigation
   par Tab reste confinée à la modale native.
8. Terminer en gardant une flèche ou Espace enfoncé : le prototype
   attend le relâchement avant la reprise. Aucun mouvement involontaire
   ni réouverture immédiate. La position reste identique.
9. Ouvrir et terminer plusieurs dialogues dans les deux pièces :
   aucune fenêtre superposée ni double action après un changement de pièce.
10. Réduire puis agrandir la fenêtre : le monde conserve son rapport
    16:9 ; le dialogue reste lisible, avec défilement si nécessaire.
    Vérifier l'absence d'erreur JavaScript dans la console.

Les confirmations de Guillaume pendant D03.01 à D03.05 couvrent les
essais locaux de chaque étape. Ce parcours complet reste le protocole
à répéter lors d'une modification ou d'une publication. La compatibilité
de tous les navigateurs et les essais sur les postes du collège ne
sont pas établis par ces confirmations.

## 4. Contrôles automatisés de logique

Avec Node.js disponible (aucun paquet npm à installer) :

```powershell
node --test tests/unit/exploration.test.mjs
```

Ces tests utilisent le moteur de test intégré à Node et des substituts
pour le DOM et Phaser. Ils contrôlent les commandes, les cibles,
les dialogues, la suspension et la reprise, les verrous de transition
et le démarrage conditionné par les données.

Ils n'exécutent ni le rendu, ni les collisions réelles d'Arcade Physics,
ni la gestion native du focus dans un navigateur. Les essais manuels
restent nécessaires. Node est un outil facultatif de contrôle : il
n'est pas requis pour faire fonctionner le jeu ou Jekyll.

Les vérifications des données sont décrites dans le
[guide des données](donnees.md). Générer aussi le site avant publication :

```powershell
bundle exec jekyll build
```

## 5. Organisation du code

| Fichier | Responsabilité |
|---|---|
| `assets/js/scenes/BootScene.js` | Charger les données et démarrer MenuScene après réussite |
| `assets/js/scenes/HospitalScene.js` | Pièces, avatar, corps physiques, transitions et coordination des interfaces |
| `assets/js/systems/InteractionSystem.js` | Portée et sélection des cibles, sans dépendance à Phaser |
| `assets/js/ui/DialoguePanel.js` | Dialogue HTML, navigation et nettoyage des événements |
| `assets/js/config/phaserConfig.js` | Scènes et Arcade Physics sans gravité |
| `assets/css/main.css` | Présentation du monde et du dialogue |
| `tests/unit/exploration.test.mjs` | Vérifications de logique sans navigateur |

Le registre Phaser conserve les données de D02 entre les pièces.
Les objets du décor et le dialogue sont recréés à chaque redémarrage
de HospitalScene ; les écouteurs HTML sont retirés à l'arrêt.
Ni les JSON chargés ni les classeurs ne sont modifiés par l'exploration.

Le [suivi D03](../decisions/D03_exploration.md) précise l'avancement et
les limites. Le gestionnaire de progression, les chapitres et les
sauvegardes feront l'objet de chantiers séparés.
