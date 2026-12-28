# D04.01 — Essai de sauvegarde externe

## 1. Objet et état

La page `tests/manual/save-access.html` vérifie les accès aux fichiers
externes avant de construire le gestionnaire de sauvegarde du jeu.
Le banc d'essai et ses sept tests de logique sont prêts. Guillaume a
confirmé la chaîne locale sous Edge et Chrome ; Firefox affiche le
diagnostic d'indisponibilité prévu. Les essais sur les supports et
postes du collège restent à réaliser.

Les fichiers sont fictifs, non chiffrés et marqués
`drmaison-save-access-test`. Ils ne constituent pas le format final
`.drmaison`. Aucun nom d'élève, état de partie réel ou contenu de PAT001
n'est utilisé. Aucun stockage de secours dans le navigateur.

## 2. Serveur local isolé

Jekyll exclut `tests/`. Depuis la racine du projet, servir uniquement
le dossier du banc d'essai dans un terminal séparé :

```powershell
.\.venv\Scripts\python.exe -B -m http.server 8765 --bind 127.0.0.1 --directory tests/manual
```

Ouvrir `http://127.0.0.1:8765/save-access.html`. Ne pas ouvrir directement
le fichier HTML sur disque. Python sert les fichiers pendant cet essai ;
aucun code Python ne s'exécute dans le navigateur. Le serveur ne donne
pas accès au reste du projet. Arrêt : Ctrl+C dans son terminal.

## 3. Protocole dans chaque navigateur

Guillaume dispose d'Edge, Chrome et Firefox. Commencer par Edge, puis
répéter avec Chrome et Firefox. Consigner le navigateur, sa version,
le support testé (disque local, réseau, etc.) et les résultats affichés.

1. Lire les disponibilités indiquées. Si le sélecteur externe manque,
   les boutons concernés sont désactivés et le diagnostic doit être
   explicite. Ce cas ne valide pas la sauvegarde et n'active aucun secours.
2. Cliquer sur Créer, puis annuler le sélecteur : le choix doit pouvoir
   être relancé. Si une demande d'autorisation apparaît, vérifier aussi
   le refus explicite et sa possibilité de reprise.
3. Relancer Créer et sélectionner un dossier réservé aux essais.
   Un sous-dossier unique `DrMaison_D04_Test_<identifiant>` est créé,
   contenant `Dr Maison/Sauvegardes/` et un fichier fictif Debut.
   La page ne parcourt ni ne modifie les autres sous-dossiers.
4. Cliquer sur Écrire la révision 2 et relire : attendre la confirmation
   après fermeture du flux d'écriture et relecture à l'identique.
5. Cliquer sur Vérifier la collision et renommer : une nouvelle création
   au même nom doit être refusée sans écriture ; ensuite le fichier est
   copié sous un nom PAT001, relu et comparé, puis le provisoire Debut
   est retiré. La date de création et les octets sont conservés.
   Le contenu ne simule pas encore l'attribution d'un patient.
6. Noter le chemin affiché. Fermer complètement le navigateur, le rouvrir,
   revenir sur la page et cliquer sur Relire. Sélectionner le fichier
   PAT001 créé par l'essai : révision 2 et date doivent être conservées.
   Cette opération lit le fichier sans demander de flux d'écriture.
7. Conserver le journal affiché pour le bilan. Les fichiers d'essai
   restants sont conservés ; la page ne supprime pas le dossier de test.

Pour la portabilité, répéter la relecture depuis un autre navigateur
compatible, puis un autre poste autorisé sur le support envisagé.
Ces essais et les restrictions administratives des postes du collège
restent à réaliser ; une réussite sur disque local ne les démontre pas.

## 4. Résultats à compléter

| Environnement | Disponibilité | Écriture/relecture | Collision/renommage | Relecture après fermeture |
|---|---|---|---|---|
| Edge, poste de Guillaume | Accès utilisés disponibles | Révisions 1 et 2 réussies | Collision refusée, copie et retrait réussis | Même fichier relu, révision 2 |
| Chrome, poste de Guillaume | Accès utilisés disponibles | Révisions 1 et 2 réussies | Collision refusée, copie et retrait réussis | Même fichier relu, révision 2 |
| Firefox, poste de Guillaume | Écriture externe indisponible | Essai bloqué explicitement | Non applicable | Non testé |
| Autre poste et support cible | À tester | À tester | À tester | À tester |

### Journaux concordants transmis par Guillaume

- Edge : essai `dbe4cfdd-7099-4308-bb00-1c8b0b891aa0`, création
  `2026-12-28T15:59:55.386Z`, fichier final
  `D04_PAT001_Groupe_20261228_155955_dbe4cfdd.drmaison`.
- Chrome : essai `34e54f1c-c94b-4cbf-a465-403ffd5ea0bc`, création
  `2026-12-28T16:01:40.619Z`, fichier final
  `D04_PAT001_Groupe_20261228_160140_34e54f1c.drmaison`.
- Firefox : message « Ce navigateur ne permet pas cet essai d’écriture
  externe. Aucun mode de secours n’est utilisé. ».

Chaque journal Edge/Chrome confirme création, révision 2, refus de
collision, renommage et relecture du même fichier. Les versions exactes
des navigateurs et la nature du support ne sont pas renseignées.
Ces essais ne démontrent pas la portabilité interposte ni la résistance
aux interruptions sur un support réseau.

La page ne contient aucun appel à `alert()`, `confirm()` ou `prompt()`.
Les sélecteurs et demandes d'autorisation d'accès aux fichiers relèvent
du navigateur. Leur accord reste nécessaire ; la page ne les contourne pas.

## 5. Contrôles de logique et limites

```powershell
node --test tests/unit/save-access.test.mjs
```

Sept tests en mémoire vérifient le refus des collisions et permissions,
l'arrêt d'un flux en échec, la vérification avant retrait du provisoire,
sa conservation en cas d'erreur et la reconnaissance d'un fichier d'essai.
Ils ne démontrent ni les permissions natives ni la résistance d'un disque
à une interruption d'écriture.

`createWritable()` est fermé avant toute annonce de réussite. Le nom
est contrôlé avant création, mais l'API employée n'offre pas ici une
création exclusive atomique. Un autre programme pourrait modifier le
dossier entre deux opérations. Réserver le dossier aux essais et ne pas
modifier ses fichiers pendant une opération. Le prototype ne prétend
pas résoudre ces accès concurrents.

Le renommage utilise copie, vérification puis retrait, pas un déplacement
atomique. Une interruption ou un refus de suppression peut laisser les
deux fichiers. Le banc d'essai signale l'échec et ne tente pas de nettoyer
les fichiers de façon automatique. La robustesse aux interruptions reste
à vérifier sur les supports ciblés, uniquement avec des fichiers fictifs.

## 6. Références techniques

- [MDN — showDirectoryPicker](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker) : disponibilité limitée, contexte sécurisé, activation par une action utilisateur.
- [MDN — createWritable](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemFileHandle/createWritable) : flux d'écriture et erreurs possibles.
- [Chrome — File System Access API](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access) : accès aux fichiers externes et limites du déplacement natif hors OPFS.

Le [cadrage D04](../decisions/D04_progression_reprise.md) conserve les
choix de format, de versions et de clé pour les étapes suivantes.
