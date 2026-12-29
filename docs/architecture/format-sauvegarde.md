# D04.03 — Format de sauvegarde et protection

## 1. Choix retenu et périmètre

Guillaume a accepté la limite d'une clé accessible techniquement dans
une application statique. Le format utilise AES-GCM via Web Crypto,
sans implémentation cryptographique maison ni mot de passe élève.
La clé commune est distribuée avec le jeu pour permettre la lecture
par une autre installation de la même version.

Ce mécanisme évite la lecture directe de l'état dans un éditeur et
contrôle l'intégrité avec AES-GCM. Il ne garantit pas la confidentialité
face à une personne qui inspecte l'application et ne constitue pas une
protection anti-triche absolue. Aucune donnée confidentielle ne doit
être placée dans la partie. Le contrat D04.02 exclut les prénoms.

Le module réalise uniquement le codage et le décodage en mémoire.
Le [gestionnaire D04.05](gestion-sauvegarde.md) coordonne désormais les
instantanés de GameState et les flux de fichier. Les autorisations
interactives et les menus restent à raccorder. Les fichiers fictifs
non chiffrés de D04.01 ne sont pas convertis en parties du jeu.

## 2. Enveloppe externe

Le fichier `.drmaison` est un objet JSON UTF-8 terminé par un saut de
ligne. Il contient exactement les champs suivants :

| Champ | Valeur ou rôle |
|---|---|
| `format` | `"drmaison"` |
| `formatVersion` | `"1.0"` |
| `cipher` | `"AES-256-GCM"` |
| `keyId` | `"drmaison-save-v1"` |
| `iv` | Base64 canonique de 12 octets aléatoires renouvelés à chaque codage |
| `payload` | Base64 du résultat AES-GCM, incluant la balise d'authentification de 128 bits |

Le contenu logique est l'état JSON défini dans le
[contrat de partie](etat-partie.md), encodé en UTF-8 avant chiffrement.
Les quatre versions et les informations du groupe sont dans ce contenu,
sans copie en clair dans l'enveloppe.

Les quatre champs fixes de l'en-tête sont authentifiés comme données
associées AES-GCM. Leur représentation est un tableau JSON dans l'ordre
`format`, `formatVersion`, `cipher`, `keyId`, encodé en UTF-8. L'ordre des
propriétés de l'objet reçu n'affecte donc pas cette représentation.

La limite initiale est de 4 Mio pour le fichier externe UTF-8, après
encodage base64. Les médias et catalogues fixes restent référencés,
pas copiés dans la sauvegarde. Le lecteur de fichiers devra contrôler
`File.size` avant sa lecture ; le codec contrôle aussi la taille de
la chaîne reçue. Cette limite ne fixe pas une taille du JSON logique
de 4 Mio, car l'enveloppe augmente la taille.

## 3. Clé et paramètres

`assets/js/config/saveFormatConfig.js` contient la clé commune de
256 bits et l'identifiant de cette version. Elle a été générée une fois
par le générateur cryptographique standard de Node. Elle n'est pas
une clé personnelle ni un secret à saisir par les élèves.

Le module importe cette clé dans Web Crypto, avec les usages limités
au chiffrement/déchiffrement et sans export de l'objet CryptoKey.
Cela ne masque pas les octets déjà distribués dans la configuration.

Un IV de 96 bits est produit par `crypto.getRandomValues()` à chaque
codage, y compris pour réécrire un état identique. Le chiffrement,
la balise et sa vérification sont entièrement effectués par Web Crypto.

Ne pas remplacer la clé en conservant silencieusement le même
`keyId` et la même version de format : les anciennes parties ne seraient
plus lisibles. Conserver la configuration avec chaque version diffusée.
Les versions incompatibles sont refusées sans migration, conformément
au GDD. Aucun paramètre ni clé n'est chargé depuis une adresse indiquée
par le fichier de partie.

## 4. Contrat du module

`assets/js/systems/SaveCodec.js` exporte la classe `SaveCodec` :

- `new SaveCodec(validateState)` : le validateur métier synchrone est
  obligatoire ; il doit lever une erreur en cas d'état invalide et ne
  doit pas modifier l'état ;
- `encode(state)` : valide les versions et l'état métier, sérialise,
  chiffre et renvoie la chaîne du fichier ;
- `decode(serialized)` : vérifie l'enveloppe, déchiffre, contrôle les
  versions et l'état métier, puis renvoie l'objet logique validé.

Depuis D04.04, `validateSavedState` est exporté par GameState pour
contrôler un instantané complet du prototype et sa date de sauvegarde.
Le raccordement prévu est `new SaveCodec(validateSavedState)`. Aucun état
ne doit être utilisé par l'application sans ce contrôle. Les tests
propres au codec utilisent une fixture minimale ; les tests de GameState
vérifient en complément l'aller-retour d'un instantané complet.

Le module refuse les champs supplémentaires de l'enveloppe, les
encodages base64 non canoniques, les tailles incorrectes, les versions
incompatibles et les incohérences scénario/patient. Il accepte le socle
`PROTO_D04` v2 sans patient ou PAT001 v6 de difficulté intermédiaire,
avec la version de jeu 0.2.0 depuis D04.09. Les anciennes parties 0.1.0
ne sont pas migrées.
Les valeurs JavaScript non JSON sont refusées au codage au lieu d'être
silencieusement omises ou transformées.

Une erreur de format, de vérification ou de validation ne modifie
aucun fichier et ne remplace pas l'état courant. Le futur chargeur
présentera le résumé uniquement après réussite complète ; il conservera
un original refusé sans tentative de réparation automatique.

## 5. Vérifications

```powershell
node --test tests/unit/save-codec.test.mjs
```

Neuf tests réussis : contenu UTF-8 et absence de mutation, nouvelle
instance de lecture, IV renouvelé, interopérabilité avec l'API native,
refus après corruption, enveloppe stricte, quatre versions et patient,
validateur obligatoire, valeurs non JSON et taille maximale.

Ces contrôles utilisent réellement Web Crypto dans Node, mais ne
démontrent pas encore la relecture d'un fichier chiffré entre deux
postes du collège. Ce raccordement et ces essais restent à réaliser.

## 6. Références

- [MDN — AES-GCM et ses paramètres](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams) : IV, données associées et balise.
- [MDN — importKey](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/importKey) : import d'une clé dans Web Crypto.
- [MDN — encrypt](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/encrypt) : chiffrement authentifié fourni par l'API.

Les choix répondent à GDD_05 MC08.10 et au
[cadrage D04](../decisions/D04_progression_reprise.md), sans modifier
les classeurs ni les sept exports D02.
