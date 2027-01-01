# Doorbell Camera Card by Lutarym

**English** | [Deutsch](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/docs/README.de.md) | [Français](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/docs/README.fr.md) | [Español](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/docs/README.es.md) | [日本語](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/docs/README.ja.md)

Version: 1.4.0

![Doorbell Camera Card by Lutarym](docs/Doorbell.png)

A Lovelace card for Home Assistant that shows when someone rang the doorbell, with the camera image of every visit in a 3D rotary card file, like the old desk phone index. When someone rings, it opens the live camera image in fullscreen.

## Features

- Shows the last 30 visits as index cards on a horizontal axle, in real 3D, the newest in front
- Flip through the cards up and down: swipe with a finger, drag with the mouse, use the mouse wheel, the arrow buttons or the arrow keys. The front card folds down and the next one follows
- Every card has a tab with its time. Tap a tab to flip straight to that card
- Tap the front card to open its image in fullscreen. Tap again, press the X or the Escape key to close it
- Swipe left or right in fullscreen to browse through earlier and later visits
- Adapts to the width and height of the card, also in the sections view
- After one minute without input, the card file returns to the newest visit
- Tap the clock icon to open the log with all visits of the last day, week, month or year
- Opens the live camera image in fullscreen when the doorbell rings, with configurable display time
- Every visit shows the time, the day and the stored camera image (images require the integration below)
- Full configuration in the visual card editor
- Contains only its own code: no external libraries, fonts or files

## Snapshots

To store a camera snapshot of every press, install the integration [Event Snapshot Recorder by Lutarym](https://github.com/Lutarym/Event-Snapshot-Recorder-by-Lutarym) and set it up for the same doorbell entity. The card detects it automatically. With the integration, the history is also kept for one year, independent of the recorder settings.

## Installation

### HACS (custom repository)

1. Open HACS in Home Assistant.
2. Open the menu (three dots, top right) and choose **Custom repositories**.
3. Add the URL `https://github.com/Lutarym/Doorbell-Camera-by-Lutarym` and select the type **Dashboard**.
4. Search for **Doorbell Camera Card by Lutarym** and download it.
5. Reload your browser.

### Manual

1. Copy `dist/doorbell-camera-card-by-lutarym.js` to `/config/www/`.
2. Go to **Settings > Dashboards > Resources** and add `/local/doorbell-camera-card-by-lutarym.js?v=1.4.0` as **JavaScript module**.
3. Reload your browser.

## Update

With HACS, install the offered update and reload your browser. After a manual installation, replace the file and change the number after `?v=` in the resource to the new version, so that the browser does not use the old file.

## Configuration

Edit your dashboard, choose **Add card** and pick **Doorbell Camera Card by Lutarym**. All options can be set in the visual editor. The card and its editor are available in German, English, French and Japanese, following the language set in Home Assistant.

| Option | Field in the editor | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `name` | Card name | no | `Doorbell Camera Card by Lutarym` | Name shown in fullscreen and in the log. The default name is not displayed |
| `entity` | Doorbell entity | yes |  | Doorbell entity (`binary_sensor` or `event`) |
| `camera_entity` | Camera entity | no |  | Camera entity shown in fullscreen |
| `duration` | Camera image display time (seconds) | no | `30` | Display time of the camera image in seconds (1 to 600) |

### YAML example

```yaml
type: custom:doorbell-camera-card-by-lutarym
name: Doorbell Camera Card by Lutarym
entity: binary_sensor.doorbell
camera_entity: camera.front_door
duration: 30
```

## Notes

- For `binary_sensor` and similar entities, only the change to `on` counts as a press.
- For `event` entities, the event type decides: if the entity offers a ring type (e.g. `ring`), only that counts. Otherwise releases and detections (e.g. `released`, `motion`) are ignored.
- The fullscreen camera image only appears on devices where the dashboard with this card is currently open, and only within 30 seconds after the press. The clock of the device must be correct.
- Presses missed while the device was offline or another view was open are added to the list afterwards.
- If the camera is not available, the fullscreen view shows a message instead of the image.
- Presses are loaded from the Home Assistant history of up to 365 days.
- Without the integration, presses come from the recorder history. By default, the recorder keeps only 10 days. To see a full month or year, raise `purge_keep_days` in the recorder configuration.
- Without a stored image, the visit appears as a card with a bell, time and day. The card file stays three-dimensional.
- Swiping or using the mouse wheel on the cards flips the cards. Next to the cards, and when the first or last card is reached, the same movement scrolls the dashboard.
- If reduced motion is set on the device, the card file stays three-dimensional and can be flipped, but without animation.
- The card always has a dark background, regardless of the Home Assistant theme.

## License

GNU General Public License v3.0 (GPL-3.0), see [LICENSE](LICENSE).
