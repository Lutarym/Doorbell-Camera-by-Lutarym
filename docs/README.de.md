# Doorbell Camera Card by Lutarym

[English](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/README.md) | **Deutsch** | [Français](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/docs/README.fr.md) | [Español](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/docs/README.es.md) | [日本語](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/docs/README.ja.md)

Version: 1.4.0

![Doorbell Camera Card by Lutarym](Doorbell.png)

Eine Lovelace-Karte für Home Assistant, die zeigt, wann es geklingelt hat, mit dem Kamerabild zu jedem Besuch in einer drehbaren 3D-Rollkartei wie bei den alten Telefonkarten. Beim Klingeln öffnet sie das Live-Bild der Kamera im Vollbild.

## Funktionen

- Zeigt die letzten 30 Besuche als Karteikarten an einer waagerechten Achse, in echtem 3D, der neueste steht vorne
- Blättern nach oben und unten: mit dem Finger wischen, mit der Maus ziehen, mit dem Mausrad, den Pfeilknöpfen oder den Pfeiltasten. Die vordere Karte klappt nach unten um, die nächste folgt
- Jede Karte hat einen Reiter mit der Uhrzeit. Ein Tipp auf einen Reiter blättert direkt zu dieser Karte
- Ein Tipp auf die vordere Karte öffnet ihr Bild im Vollbild. Ein weiterer Tipp, das X oder die Escape-Taste schließt es
- Wischen nach links oder rechts blättert im Vollbild durch frühere und spätere Besuche
- Passt sich an Breite und Höhe der Karte an, auch in der Abschnittsansicht
- Nach einer Minute ohne Bedienung blättert die Kartei zurück zum neuesten Besuch
- Ein Tipp auf das Uhrsymbol öffnet das Protokoll mit allen Besuchen des letzten Tages, der letzten Woche, des letzten Monats oder Jahres
- Öffnet beim Klingeln das Live-Bild der Kamera im Vollbild, die Anzeigedauer ist einstellbar
- Jeder Besuch zeigt Uhrzeit, Tag und das gespeicherte Kamerabild (Bilder benötigen die unten genannte Integration)
- Vollständig im visuellen Karteneditor einstellbar
- Enthält nur eigenen Code: keine fremden Bibliotheken, Schriften oder Dateien

## Kamerabilder speichern

Damit bei jedem Klingeln ein Kamerabild gespeichert wird, installiere die Integration [Event Snapshot Recorder by Lutarym](https://github.com/Lutarym/Event-Snapshot-Recorder-by-Lutarym) und richte sie für dieselbe Klingel-Entität ein. Die Karte erkennt sie automatisch. Mit der Integration bleibt auch das Protokoll ein Jahr lang erhalten, unabhängig von den Einstellungen des Recorders.

## Installation

### HACS (benutzerdefiniertes Repository)

1. Öffne HACS in Home Assistant.
2. Öffne das Menü (drei Punkte oben rechts) und wähle **Benutzerdefinierte Repositories**.
3. Füge die URL `https://github.com/Lutarym/Doorbell-Camera-by-Lutarym` hinzu und wähle den Typ **Dashboard**.
4. Suche nach **Doorbell Camera Card by Lutarym** und lade die Karte herunter.
5. Lade den Browser neu.

### Manuell

1. Kopiere `dist/doorbell-camera-card-by-lutarym.js` nach `/config/www/`.
2. Öffne **Einstellungen > Dashboards > Ressourcen** und füge `/local/doorbell-camera-card-by-lutarym.js?v=1.4.0` als **JavaScript-Modul** hinzu.
3. Lade den Browser neu.

## Aktualisieren

Installiere mit HACS das angebotene Update und lade den Browser neu. Bei manueller Installation ersetzt du die Datei und änderst in der Ressource die Nummer hinter `?v=` auf die neue Version, damit der Browser nicht die alte Datei verwendet.

## Konfiguration

Bearbeite dein Dashboard, wähle **Karte hinzufügen** und dann **Doorbell Camera Card by Lutarym**. Alle Optionen lassen sich im visuellen Editor einstellen. Karte und Editor gibt es auf Deutsch, Englisch, Französisch und Japanisch, je nach Sprache in Home Assistant.

| Option | Feld im Editor | Pflicht | Standard | Beschreibung |
| --- | --- | --- | --- | --- |
| `name` | Name der Karte | nein | `Doorbell Camera Card by Lutarym` | Name im Vollbild und im Protokoll. Der Standardname wird nicht angezeigt |
| `entity` | Klingel Entität | ja |  | Klingel-Entität (`binary_sensor` oder `event`) |
| `camera_entity` | Kamera Entität | nein |  | Kamera-Entität für das Vollbild |
| `duration` | Anzeigedauer Kamerabild (Sekunden) | nein | `30` | Anzeigedauer des Kamerabilds in Sekunden (1 bis 600) |

### YAML-Beispiel

```yaml
type: custom:doorbell-camera-card-by-lutarym
name: Doorbell Camera Card by Lutarym
entity: binary_sensor.doorbell
camera_entity: camera.front_door
duration: 30
```

## Hinweise

- Bei `binary_sensor` und ähnlichen Entitäten zählt nur der Wechsel auf `on` als Klingeln.
- Bei `event`-Entitäten entscheidet der Ereignistyp: Bietet die Entität einen Klingeltyp an (z. B. `ring`), zählt nur dieser. Sonst werden Loslassen und Erkennungen (z. B. `released`, `motion`) ignoriert.
- Das Vollbild erscheint nur auf Geräten, auf denen das Dashboard mit dieser Karte gerade geöffnet ist, und nur innerhalb von 30 Sekunden nach dem Klingeln. Die Uhr des Geräts muss stimmen.
- Klingeln, das verpasst wurde, weil das Gerät offline oder eine andere Ansicht geöffnet war, wird nachträglich in die Liste aufgenommen.
- Ist die Kamera nicht verfügbar, zeigt das Vollbild eine Meldung statt des Bildes.
- Die Klingelzeiten werden aus dem Verlauf von Home Assistant geladen, bis zu 365 Tage zurück.
- Ohne die Integration stammen die Klingelzeiten aus dem Recorder. Er behält standardmäßig nur 10 Tage. Für einen ganzen Monat oder ein ganzes Jahr erhöhe `purge_keep_days` in der Recorder-Konfiguration.
- Ist kein Bild gespeichert, erscheint der Besuch als Karte mit Glocke, Uhrzeit und Tag. Die Kartei bleibt räumlich.
- Wischen oder Mausrad auf den Karten blättert die Kartei. Neben den Karten und am Anfang oder Ende der Kartei scrollt dieselbe Bewegung das Dashboard.
- Ist auf dem Gerät reduzierte Bewegung eingestellt, bleibt die Kartei räumlich und lässt sich blättern, aber ohne Animation.
- Die Karte hat immer einen dunklen Hintergrund, unabhängig vom Design in Home Assistant.

## Lizenz

GNU General Public License v3.0 (GPL-3.0), siehe [LICENSE](../LICENSE).
