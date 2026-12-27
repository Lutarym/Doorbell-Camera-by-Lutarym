# Doorbell Camera Card by Lutarym

[English](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/README.md) | [Deutsch](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/docs/README.de.md) | **Français** | [Español](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/docs/README.es.md) | [日本語](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/docs/README.ja.md)

Version: 1.1.0

![Doorbell Camera Card by Lutarym](Doorbell.png)

Une carte Lovelace pour Home Assistant qui montre quand on a sonné, avec l'image de la caméra pour chaque visite. Quand quelqu'un sonne, elle ouvre l'image en direct de la caméra en plein écran.

## Fonctionnalités

- Affiche les 5 dernières visites sous forme de « tunnel temporel » : la plus récente devant, les précédentes derrière
- Chaque visite indique l'heure, le jour et l'image enregistrée de la caméra (les images nécessitent l'intégration ci-dessous)
- Un appui sur une image l'ouvre en plein écran. Un nouvel appui, la croix ou la touche Échap la ferme
- Un balayage vers la gauche ou la droite, sur la carte ou en plein écran, fait défiler les visites
- Après une minute sans interaction, la visite la plus récente revient devant
- Seul l'appui compte comme coup de sonnette, pas le relâchement
- L'icône d'horloge ouvre l'historique du dernier jour, de la dernière semaine, du dernier mois ou de la dernière année
- Ouvre l'image en direct de la caméra en plein écran quand on sonne
- La durée d'affichage de l'image en direct est réglable
- Configuration complète dans l'éditeur visuel de cartes

## Photos

Pour enregistrer une photo de la caméra à chaque coup de sonnette, installez l'intégration [Event Snapshot Recorder by Lutarym](https://github.com/Lutarym/event-snapshot-recorder-by-lutarym) et configurez-la pour la même entité de sonnette. La carte la détecte automatiquement. Avec l'intégration, l'historique est aussi conservé pendant un an, quels que soient les réglages du recorder.

## Installation

### HACS (dépôt personnalisé)

1. Ouvrez HACS dans Home Assistant.
2. Ouvrez le menu (trois points, en haut à droite) et choisissez **Dépôts personnalisés**.
3. Ajoutez l'URL `https://github.com/Lutarym/Doorbell-Camera-by-Lutarym` et sélectionnez le type **Tableau de bord**.
4. Recherchez **Doorbell Camera Card by Lutarym** et téléchargez la carte.
5. Rechargez votre navigateur.

### Installation manuelle

1. Copiez `dist/doorbell-camera-card-by-lutarym.js` dans `/config/www/`.
2. Ouvrez **Paramètres > Tableaux de bord > Ressources** et ajoutez `/local/doorbell-camera-card-by-lutarym.js?v=1.1.0` comme **Module JavaScript**.
3. Rechargez votre navigateur.

## Mise à jour

Avec HACS, installez la mise à jour proposée et rechargez votre navigateur. Après une installation manuelle, remplacez le fichier et indiquez la nouvelle version après `?v=` dans la ressource, afin que le navigateur n'utilise pas l'ancien fichier.

## Configuration

Modifiez votre tableau de bord, choisissez **Ajouter une carte**, puis **Doorbell Camera Card by Lutarym**. Toutes les options se règlent dans l'éditeur visuel. La carte et son éditeur sont en allemand ; le tableau indique donc aussi les noms des champs en allemand.

| Option | Champ dans l'éditeur | Obligatoire | Par défaut | Description |
| --- | --- | --- | --- | --- |
| `name` | Name der Karte | non | `Doorbell Camera Card by Lutarym` | Nom affiché en plein écran et dans l'historique. Le nom par défaut n'est pas affiché |
| `entity` | Klingel Entität | oui |  | Entité de la sonnette (`binary_sensor` ou `event`) |
| `camera_entity` | Kamera Entität | non |  | Entité de la caméra affichée en plein écran |
| `duration` | Anzeigedauer Kamerabild (Sekunden) | non | `30` | Durée d'affichage de l'image en secondes (1 à 600) |

### Exemple YAML

```yaml
type: custom:doorbell-camera-card-by-lutarym
name: Doorbell Camera Card by Lutarym
entity: binary_sensor.doorbell
camera_entity: camera.front_door
duration: 30
```

## Remarques

- Pour les entités `binary_sensor` et similaires, seul le passage à `on` compte comme un coup de sonnette.
- Pour les entités `event`, le type d'événement est déterminant : si l'entité propose un type de sonnerie (par exemple `ring`), seul celui-ci compte. Sinon, les relâchements et les détections (par exemple `released`, `motion`) sont ignorés.
- Le plein écran n'apparaît que sur les appareils où le tableau de bord contenant cette carte est ouvert, et seulement dans les 30 secondes qui suivent le coup de sonnette. L'horloge de l'appareil doit être à l'heure.
- Les coups de sonnette manqués parce que l'appareil était hors ligne ou qu'une autre vue était ouverte sont ajoutés ensuite à la liste.
- Si la caméra n'est pas disponible, le plein écran affiche un message à la place de l'image.
- Les coups de sonnette sont chargés depuis l'historique de Home Assistant, jusqu'à 365 jours en arrière.
- Sans l'intégration, les données proviennent du recorder, qui ne conserve que 10 jours par défaut. Pour voir un mois ou une année entière, augmentez `purge_keep_days` dans la configuration du recorder.
- Sans image enregistrée, la visite apparaît sous forme de carte avec l'heure et le jour uniquement.
- La carte a toujours un fond sombre, quel que soit le thème de Home Assistant.

## Licence

GNU General Public License v3.0 (GPL-3.0), voir [LICENSE](../LICENSE).

La carte contient un extrait de la police Sora, sous licence [SIL Open Font License 1.1](OFL-Sora.txt).
