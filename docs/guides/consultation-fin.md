# D04.12 — Consultation après la fin technique

## 1. Écran disponible

Après la dernière écriture confirmée du parcours, ConsultationScene
présente le groupe, le patient, la date de dernière sauvegarde et le
bilan technique. Aucun verdict médical, score scolaire ou résultat
clinique n'est recalculé. La fin demeure celle du prototype D04.

Journal, Inventaire et Aide ouvrent les mêmes vues que pendant la partie.
Le lecteur reste accessible depuis la note acquise ou les liens du
journal. Les séquences futures et les ressources non acquises restent
masquées. Une seule modale est visible ; Fermer ou Échap rétablit le
focus sur la commande de l'écran de fin.

L'écran n'offre ni déplacement, interaction de scénario, analyse,
nouvelle décision, reprise d'aventure ou sauvegarde manuelle.
Les paramètres ne sont pas ajoutés à cette vue. La taille des textes
HTML reprend le réglage de la session s'il existe.

## 2. Lecture seule

La scène et le panneau exigent tous deux `metadata.status: completed`
et un gestionnaire `readOnly`. Un état terminé uniquement en mémoire,
dont la dernière écriture n'est pas confirmée, ne suffit pas.

Après rechargement du même fichier, le menu présente le résumé puis
Consulter. Il n'exige aucune permission d'écriture. La consultation
ne crée aucun flux, second fichier final, nouvel événement ou entrée.
Même une note jamais ouverte pendant la partie reste consultable
sans modifier `consultedResourceIds` ou le journal de la partie terminée.

Retour au menu ferme le gestionnaire en lecture seule et retire la
session du registre, sans écriture de sortie. Les commandes et
écouteurs des archives sont retirés à l'arrêt de la scène. Les doubles
clics ne provoquent pas plusieurs sorties.

Les sauvegardes 0.2.0 existantes restent compatibles. Aucun changement
de format, de classeur ou d'export D02 n'est nécessaire.

## 3. Fichiers et vérification

| Fichier | Responsabilité |
|---|---|
| `assets/js/scenes/ConsultationScene.js` | Garde de lecture seule, clavier inactif, confort et retour menu |
| `assets/js/ui/ConsultationPanel.js` | Bilan technique et seules commandes de consultation |
| `assets/js/ui/CommonPanel.js` | Archives et lecteur partagés avec le parcours |
| `assets/js/systems/ResourceSystem.js` | Absence de mutation des consultations après la fin |
| `tests/unit/consultation.test.mjs` | Cinq tests avec DOM et fichiers simulés |

Les tests couvrent la dernière écriture non confirmée, les commandes
autorisées, le fichier terminé rechargé avec toute écriture interdite,
la lecture d'une note jamais consultée, le focus, la sortie et le
nettoyage. Ils ne remplacent pas le contrôle visuel dans le navigateur.

### Essai local à confirmer dans Edge ou Chrome

1. Terminer le parcours technique et attendre la fin de la sauvegarde.
2. Vérifier le bilan technique, le groupe, PAT001 et les commandes
   Journal, Inventaire, Aide et Retour au menu.
3. Ouvrir la note depuis l'inventaire puis depuis le journal ; tester
   Retour, Échap et Fermer. Aucun dialogue d'aventure ne doit apparaître.
4. Revenir au menu, charger le même fichier terminé et choisir Consulter.
   Aucune permission d'écriture ni nouveau fichier ne doit être demandé.
5. Si possible, terminer une partie sans lire la note avant la fin :
   sa lecture finale doit rester possible et ne pas ajouter d'entrée
   de première consultation au journal enregistré.

Voir les [archives](archives-ressources.md), le
[chargement](chargement-partie.md) et le
[suivi D04](../decisions/D04_progression_reprise.md).
