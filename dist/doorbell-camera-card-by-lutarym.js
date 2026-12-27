/* Doorbell Camera Card by Lutarym für Home Assistant
 * Version 1.2.0
 * Zeigt die letzten Besuche als räumlichen Kreis aus Karten mit Kamerabild und Uhrzeit.
 * Ziehen, Wischen oder Mausrad dreht den Kreis, Antippen der vorderen Karte öffnet das Vollbild.
 * Bei einem Klingeln erscheint das Kamerabild im Vollbild.
 * Mit der Integration "Event Snapshot Recorder by Lutarym" werden zusätzlich
 * Kamerabilder gespeichert und auf den Karten angezeigt.
 *
 * Copyright (C) 2026 Lutarym
 * Lizenz: GNU General Public License v3.0 (GPL-3.0), siehe Datei LICENSE oder
 * https://www.gnu.org/licenses/gpl-3.0.html
 */

const VERSION = "1.2.0";
const HISTORY_DAYS = 365;
const MAX_ENTRIES = 8;
const PERIODS = [
  { key: "day", label: "1 Tag", days: 1 },
  { key: "week", label: "1 Woche", days: 7 },
  { key: "month", label: "1 Monat", days: 30 },
  { key: "year", label: "1 Jahr", days: 365 },
];
// Nur bei frischem Klingeln Vollbild zeigen. Großzügig, falls die Uhr des Tablets etwas abweicht
const FRESH_MS = 30000;
// Überlappung beim Nachladen des Verlaufs nach einer Unterbrechung
const RELOAD_OVERLAP_MS = 3600000;
const INVALID = ["unavailable", "unknown", "", null, undefined];

const DEFAULT_NAME = "Doorbell Camera Card by Lutarym";
const WS_TYPE = "lutarym_event_snapshot_recorder/presses";

// Event Typen, die eindeutig ein Klingeln sind ("ring" ist der Standard von Home Assistant)
const RING_TYPE = /(^|_)(ring|ding|doorbell)(_|$)/;
// Event Typen, die kein Drücken sind
const NO_PRESS_TYPE =
  /(^|_)(release|released|up|end|ended|stop|stopped|motion|person|people|human|vehicle|animal|pet|package|face)(_|$)/;
// Taster, die pro Druck mehrere Ereignisse melden (Matter, Shelly): nur das erste zählt
const FIRST_PRESS_TYPES = ["initial_press", "btn_down"];

function isPressType(type, types) {
  if (!type) return true;
  const known = Array.isArray(types) && types.length ? types : [type];
  const possible = known.filter((t) => !NO_PRESS_TYPE.test(t));
  // Gerät meldet nur solche Typen: lieber alles zählen als nie zu klingeln
  if (!possible.length) return known === types;
  const ring = possible.filter((t) => RING_TYPE.test(t));
  if (ring.length) return ring.includes(type);
  const first = possible.filter((t) => FIRST_PRESS_TYPES.includes(t));
  if (first.length) return first.includes(type);
  return possible.includes(type);
}

const SWIPE_PX = 45;
const DRAG_PX = 6;
const BACK_MS = 60000;

const svg = (path) =>
  `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const ICON_LOG = svg('<path d="M3.5 12a8.5 8.5 0 1 0 2.7-6.2L3.5 8.3M3.5 3.8v4.5H8M12 7.5V12l3 2"/>');
const ICON_CLOSE = svg('<path d="M5 5l14 14M19 5L5 19"/>');
const ICON_LEFT = svg('<path d="M15 5l-7 7 7 7"/>');
const ICON_RIGHT = svg('<path d="M9 5l7 7-7 7"/>');
const ICON_BELL = svg('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4"/>');

const WHEN_CSS = `
  .when { position: absolute; display: flex; align-items: baseline; line-height: 1.15; pointer-events: none;
    font-family: var(--ha-font-family-body, system-ui), system-ui, sans-serif; font-weight: 500; }
  .time { letter-spacing: -0.02em; }
  [hidden] { display: none !important; }
  button { font: inherit; color: inherit; border: 0; margin: 0; padding: 0; cursor: pointer;
    -webkit-tap-highlight-color: transparent; }
  button:focus-visible { outline: 3px solid #fff; outline-offset: -5px; }`;

const CARD_CSS = `${WHEN_CSS}
  :host { display: block; height: 100%; }
  ha-card { display: block; position: relative; height: 100%; box-sizing: border-box; overflow: hidden; color: #fff;
    background: radial-gradient(120% 90% at 50% 38%, #3a4453, #1a2029 55%, #0a0c10); }
  .hint { padding: 28px 24px; font-size: 16px; line-height: 1.4; }
  /* Höhe vom Dashboard übernehmen. Ohne Vorgabe gilt das Seitenverhältnis */
  .stage { position: relative; width: 100%; height: 100%; aspect-ratio: 5 / 4; max-height: 90vh; min-height: 120px;
    overflow: hidden; touch-action: pan-y; cursor: grab; user-select: none; -webkit-user-select: none; outline: none; }
  .stage:active { cursor: grabbing; }
  .space { position: absolute; left: 50%; width: 0; height: 0; perspective-origin: 0 0; }
  .ring, .visit { position: absolute; transform-style: preserve-3d; }
  .ring { left: 0; top: 0; width: 0; height: 0; }
  .visit { left: calc(var(--w) / -2); top: calc(var(--h) / -2); width: var(--w); height: var(--h); will-change: transform; }
  .floor { position: absolute; left: calc(var(--r) * -1.5); top: calc(var(--r) * -1.5); width: calc(var(--r) * 3);
    height: calc(var(--r) * 3); border-radius: 50%; transform: translateY(calc(var(--h) / 2 + 3px)) rotateX(90deg);
    background: radial-gradient(closest-side, rgba(150,175,210,0.05), rgba(150,175,210,0.2) 66%,
      rgba(190,210,240,0.42) 67%, rgba(150,175,210,0.12) 68.5%, rgba(150,175,210,0) 100%); pointer-events: none; }
  .cast { position: absolute; left: -6%; width: 112%; bottom: calc(var(--w) * -0.17); height: calc(var(--w) * 0.34);
    transform: translateY(1px) rotateX(90deg); pointer-events: none;
    background: radial-gradient(closest-side, rgba(0,0,0,0.75), rgba(0,0,0,0.4) 55%, rgba(0,0,0,0)); }
  .edge, .face, .back { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: calc(var(--u) * 16); }
  .edge { background: #c3ccd6; }
  .face, .back { overflow: hidden; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
  .face { display: block; text-align: left; background: linear-gradient(#46515f, #232a34);
    transform: translateZ(calc(var(--u) * 3.6)); }
  .back { background: linear-gradient(140deg, #56657a, #2b333f);
    transform: rotateY(180deg) translateZ(calc(var(--u) * 3.6)); cursor: pointer; }
  .face img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .none { position: absolute; inset: 0; display: grid; place-items: center; color: rgba(255,255,255,0.4); }
  .none svg { width: 26%; height: auto; stroke-width: 1.4; }
  .shade { position: absolute; left: 0; right: 0; bottom: 0; height: 55%;
    background: linear-gradient(rgba(8,10,14,0), rgba(8,10,14,0.8)); }
  .dark { position: absolute; inset: 0; background: #0b0e13; opacity: var(--dark, 0); pointer-events: none; }
  .face .when { left: calc(var(--u) * 16); right: calc(var(--u) * 12); bottom: calc(var(--u) * 11); gap: calc(var(--u) * 9); }
  .face .time { font-size: max(18px, calc(var(--u) * 35)); }
  .face .day { font-size: max(12px, calc(var(--u) * 16)); }
  .back .when { inset: 0; flex-direction: column; align-items: center; justify-content: center; }
  .back .time { font-size: calc(var(--u) * 62); }
  .back .day { font-size: calc(var(--u) * 24); }
  .nav { position: absolute; width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center;
    background: rgba(10,12,16,0.45); }
  .newer { left: 8px; bottom: 8px; }
  .older { right: 8px; bottom: 8px; }
  .log { right: 8px; top: 8px; }
  .small .newer, .small .older { display: none; }
  .stage:focus-visible::after { content: ""; position: absolute; inset: 3px; border: 2px solid #fff;
    border-radius: 10px; pointer-events: none; }`;

const VIEWER_CSS = `${WHEN_CSS}
  .view { position: absolute; inset: 0; background: #000; color: #fff; cursor: pointer; overflow: hidden;
    touch-action: pan-y; user-select: none; -webkit-user-select: none; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
  .msg { position: absolute; inset: 0; display: grid; place-items: center; padding: 24px; text-align: center;
    font: 500 20px sans-serif; }
  .when { left: max(20px, env(safe-area-inset-left)); top: max(18px, env(safe-area-inset-top)); right: 88px;
    flex-wrap: wrap; gap: 0 14px; text-shadow: 0 0 3px rgba(0,0,0,0.8), 0 1px 14px rgba(0,0,0,0.9); }
  .time { font-size: clamp(36px, 6vmin, 64px); }
  .day { font-size: clamp(17px, 2.6vmin, 26px); }
  button { position: absolute; width: 56px; height: 56px; border-radius: 50%; display: grid; place-items: center;
    background: rgba(10,12,16,0.7); }
  .close { right: max(16px, env(safe-area-inset-right)); top: max(16px, env(safe-area-inset-top)); }
  .newer, .older { bottom: max(20px, env(safe-area-inset-bottom)); }
  .newer { left: max(16px, env(safe-area-inset-left)); }
  .older { right: max(16px, env(safe-area-inset-right)); }`;

const LABELS = {
  name: "Name der Karte",
  entity: "Klingel Entität",
  camera_entity: "Kamera Entität",
  duration: "Anzeigedauer Kamerabild (Sekunden)",
};

class DoorbellCameraCard extends HTMLElement {
  static getConfigForm() {
    return {
      schema: [
        { name: "name", selector: { text: {} } },
        { name: "entity", required: true, selector: { entity: {} } },
        { name: "camera_entity", selector: { entity: { domain: "camera" } } },
        {
          name: "duration",
          selector: { number: { min: 1, max: 600, step: 1, mode: "box" } },
        },
      ],
      computeLabel: (schema) => LABELS[schema.name] || schema.name,
    };
  }

  static getStubConfig() {
    return { name: DEFAULT_NAME, entity: "", camera_entity: "", duration: 30 };
  }

  constructor() {
    super();
    this._config = {};
    this._presses = [];
    this._ignored = [];
    this._loadedFor = null;
    this._loadedUntil = null;
    this._loading = null;
    this._wasDetached = false;
    this._prevState = undefined;
    this._lastValid = undefined;
    this._overlay = null;
    this._overlayTimer = null;
    this._tick = null;
    this._log = null;
    this._escHandler = null;
    this._period = "day";
    this._images = new Set();
    this._entryId = null;
    this._el = null;
    this._sizer = null;
    // Besuche auf dem Kreis, neueste zuerst, und ihre Elemente
    this._ring = [];
    this._cards = new Map();
    // Zeitstempel -> Promise mit der lokalen Adresse des Bildes
    this._urls = new Map();
    // Vorne stehender Besuch, null = neuester
    this._front = null;
    // Drehung des Kreises in Karten: aktuell und Ziel
    this._pos = 0;
    this._goal = 0;
    this._frame = null;
    this._geo = null;
    this._aspect = 1.6;
    this._aspectFrom = null;
    this._backTimer = null;
    this._viewer = null;
    this.attachShadow({ mode: "open" });
  }

  setConfig(config) {
    const entityChanged = !this._config || this._config.entity !== config.entity;
    this._config = { duration: 30, ...config };
    if (entityChanged) {
      this._presses = [];
      this._ignored = [];
      this._images = new Set();
      this._entryId = null;
      this._loadedFor = null;
      this._loadedUntil = null;
      this._prevState = undefined;
      this._lastValid = undefined;
      this._front = null;
      this._closeViewer();
      this._clearCards();
    }
    this._render();
  }

  connectedCallback() {
    // Einmal pro Minute neu zeichnen, damit "Heute" und "Gestern" nach Mitternacht stimmen
    this._tick = setInterval(() => this._render(), 60000);
    this._render();
    this._sizer.observe(this._el.stage);
    // Zurück aus einer anderen Ansicht: verpasstes Klingeln nachladen
    if (this._wasDetached && this._loadedFor) this._loadHistory(this._loadedFor);
    this._wasDetached = false;
  }

  disconnectedCallback() {
    this._wasDetached = true;
    clearInterval(this._tick);
    clearTimeout(this._backTimer);
    this._front = null;
    if (this._sizer) this._sizer.disconnect();
    this._closeOverlay();
    this._closeViewer();
    this._closeLog();
    this._clearCards();
  }

  _clearCards() {
    this._cards.forEach((el) => el.remove());
    this._cards.clear();
    this._ring = [];
    this._aspectFrom = null;
    cancelAnimationFrame(this._frame);
    this._frame = null;
    this._dropUrls();
  }

  set hass(hass) {
    const reconnected = this._hass && this._hass.connected === false && hass.connected !== false;
    this._hass = hass;
    const id = this._config.entity;
    if (!id) return;
    const st = hass.states[id];
    if (!st) {
      this._render();
      return;
    }

    if (this._loadedFor !== id) {
      this._loadedFor = id;
      this._loadHistory(id);
      this._render();
    } else if (reconnected) {
      // Verbindung war unterbrochen: verpasstes Klingeln nachladen
      this._loadHistory(id);
    }

    const prev = this._prevState;
    const cur = st.state;
    this._prevState = cur;
    if (cur === prev) return;

    const changed = new Date(st.last_changed).getTime() || Date.now();
    let ts = changed;
    let pressed = false;
    if (id.startsWith("event.")) {
      // Event Entität: der Zustand ist der Zeitpunkt des Ereignisses, jeder neue zählt.
      // Auch der erste nach "unknown", das ist das allererste Klingeln
      if (!INVALID.includes(cur)) {
        if (prev !== undefined && cur !== this._lastValid) {
          if (isPressType(st.attributes.event_type, st.attributes.event_types)) {
            pressed = true;
            ts = Date.parse(cur) || changed;
          } else {
            this._ignored.push(changed);
          }
        }
        this._lastValid = cur;
      }
    } else {
      // Alle anderen: nur der Wechsel auf "on" zählt (gedrückt), "off" (losgelassen) wird ignoriert
      pressed = prev !== undefined && cur === "on";
    }

    if (pressed) {
      this._front = null;
      this._addPresses([ts]);
      // Nach einer Unterbrechung kann das Klingeln lange her sein, dann nur ins Protokoll
      if (Date.now() - ts < FRESH_MS) this._showCamera();
      if (this._entryId) {
        // Bild wird von der Integration gespeichert, danach Protokoll neu laden
        setTimeout(() => this._loadIntegration(id), 4000);
        setTimeout(() => this._loadIntegration(id), 15000);
      }
    }
  }

  async _loadIntegration(id) {
    try {
      const res = await this._hass.callWS({ type: WS_TYPE, entity_id: id });
      if (this._config.entity !== id) return true;
      this._entryId = res.entry_id;
      this._images = new Set(res.presses.filter((p) => p.image).map((p) => p.ts));
      this._addPresses(res.presses.map((p) => p.ts));
      return true;
    } catch (err) {
      return false;
    }
  }

  async _loadHistory(id) {
    if (this._loading === id) return;
    this._loading = id;
    // Integration liefert Bilder und Zeiten ab ihrer Installation,
    // der Recorder Verlauf ergänzt die Zeiten davor
    await this._loadIntegration(id);
    try {
      if (this._config.entity !== id) return;
      const now = Date.now();
      // Beim Nachladen nur den Zeitraum seit dem letzten Laden abfragen
      const start =
        this._loadedUntil !== null
          ? this._loadedUntil - RELOAD_OVERLAP_MS
          : now - HISTORY_DAYS * 86400000;
      const isEvent = id.startsWith("event.");
      const res = await this._hass.callWS({
        type: "history/history_during_period",
        start_time: new Date(start).toISOString(),
        entity_ids: [id],
        // Bei Event Entitäten steht der Typ des Ereignisses in den Attributen
        minimal_response: !isEvent,
        no_attributes: !isEvent,
        significant_changes_only: false,
      });
      if (this._config.entity !== id) return;
      this._loadedUntil = now;
      const list = (res && res[id]) || [];
      const st = this._hass.states[id];
      const types = st && st.attributes.event_types;
      const found = [];
      let prev;
      list.forEach((item, index) => {
        const s = item.s;
        const ts = Math.floor((item.lc !== undefined ? item.lc : item.lu) * 1000);
        if (isEvent) {
          if (!INVALID.includes(s)) {
            // Doppelte Zeilen (z.B. nach Neustart) haben denselben Zeitpunkt und fallen später weg
            if (isPressType(item.a && item.a.event_type, types)) found.push(Date.parse(s) || ts);
            else this._ignored.push(ts);
          }
        } else if (index > 0 && s === "on" && prev !== "on") {
          found.push(ts);
        }
        prev = s;
      });
      this._addPresses(found);
    } catch (err) {
      console.error("doorbell-camera-card-by-lutarym: Verlauf konnte nicht geladen werden", err);
    } finally {
      if (this._loading === id) this._loading = null;
    }
  }

  _addPresses(list) {
    // Die Integration kennt den Event Typ nicht, daher Loslassen usw. hier aussortieren
    const ignored = new Set();
    this._ignored.forEach((ts) => [-2, -1, 0, 1, 2].forEach((d) => ignored.add(ts + d)));
    const all = this._presses
      .concat(list)
      .filter((ts) => !ignored.has(ts))
      .sort((a, b) => a - b);
    const clean = [];
    for (const ts of all) {
      const last = clean.length - 1;
      // Doppelte Einträge (Verlauf und Live Erkennung) entfernen
      if (last < 0 || ts - clean[last] > 1000) clean.push(ts);
      // Den Zeitstempel behalten, unter dem das Bild gespeichert ist
      else if (this._images.has(ts) && !this._images.has(clean[last])) clean[last] = ts;
    }
    this._presses = clean;
    this._render();
  }

  _showCamera() {
    const cam = this._config.camera_entity;
    if (!cam || !this._hass) return;
    this._closeOverlay();
    // Wer jetzt vor der Tür steht, geht vor
    this._closeViewer();
    this._setFront(null);

    const camState = this._hass.states[cam];
    const token =
      camState && camState.state !== "unavailable" ? camState.attributes.access_token : undefined;

    const overlay = document.createElement("div");
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:99999;background:#000;display:flex;" +
      "align-items:center;justify-content:center;cursor:pointer;";
    // Liegt hinter dem Bild und ist nur zu sehen, solange keines da ist
    const msg = document.createElement("div");
    msg.style.cssText =
      "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;" +
      "padding:24px;text-align:center;color:#fff;font:500 1.5em sans-serif;";
    const failed = "Es hat geklingelt. Kamerabild nicht verfügbar.";
    msg.textContent = token ? "Kamerabild wird geladen" : failed;
    overlay.appendChild(msg);
    if (token) {
      const img = document.createElement("img");
      img.style.cssText = "position:relative;width:100%;height:100%;object-fit:contain;";
      img.onerror = () => {
        img.remove();
        msg.textContent = failed;
      };
      img.src = this._hass.hassUrl(
        `/api/camera_proxy_stream/${cam}?token=${encodeURIComponent(token)}`
      );
      overlay.appendChild(img);
    }
    overlay.addEventListener("click", () => this._closeOverlay());
    document.body.appendChild(overlay);
    this._overlay = overlay;

    const seconds = Number(this._config.duration) > 0 ? Number(this._config.duration) : 30;
    this._overlayTimer = setTimeout(() => this._closeOverlay(), seconds * 1000);
  }

  _closeOverlay() {
    clearTimeout(this._overlayTimer);
    this._overlayTimer = null;
    if (this._overlay) {
      const img = this._overlay.querySelector("img");
      if (img) {
        img.onerror = null;
        img.src = "";
      }
      this._overlay.remove();
      this._overlay = null;
    }
  }

  _esc(text) {
    return String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  }

  _fmt(ts, withWeekday) {
    const d = new Date(ts);
    const date = new Intl.DateTimeFormat("de-DE", {
      weekday: withWeekday ? "short" : undefined,
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
    }).format(d);
    const time = new Intl.DateTimeFormat("de-DE", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(d);
    return { date, time };
  }

  _row(ts) {
    const f = this._fmt(ts, true);
    const cam = this._images.has(ts)
      ? `<button class="cam" data-img="${ts}" title="Bild anzeigen"><ha-icon icon="mdi:camera"></ha-icon></button>`
      : `<span class="cam"></span>`;
    return `<li><span class="d">${this._esc(f.date)}</span><span class="t">${this._esc(f.time)}</span>${cam}</li>`;
  }

  // ---------------------------------------------------------------- Bilder

  // Liefert eine lokale Adresse des gespeicherten Bildes oder null, wenn es das Bild nicht mehr gibt
  _imageUrl(ts) {
    const known = this._urls.get(ts);
    if (known) return known;
    const urls = this._urls;
    const load = this._fetchImage(ts).catch((err) => {
      // Netzfehler nicht merken, damit es später noch einmal versucht wird
      if (urls.get(ts) === load) urls.delete(ts);
      throw err;
    });
    urls.set(ts, load);
    return load;
  }

  async _fetchImage(ts) {
    // Bilder liegen geschützt in der Integration, Abruf nur mit kurzlebiger Signatur
    const signed = await this._hass.callWS({
      type: "auth/sign_path",
      path: `/api/lutarym_event_snapshot_recorder/image/${this._entryId}/${ts}.jpg`,
      expires: 60,
    });
    const res = await fetch(this._hass.hassUrl(signed.path));
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return URL.createObjectURL(await res.blob());
  }

  _dropUrls(keep) {
    for (const [ts, load] of this._urls) {
      if (keep && keep.has(ts)) continue;
      this._urls.delete(ts);
      load.then((url) => url && URL.revokeObjectURL(url)).catch(() => {});
    }
  }

  // ------------------------------------------------------------- 3D-Kreis

  _dayName(ts) {
    const day = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
    const date = new Date(ts);
    const now = new Date();
    const diff = day(now) - day(date);
    if (diff === 0) return "Heute";
    if (diff === 1) return "Gestern";
    if (diff > 1 && diff < 7) return new Intl.DateTimeFormat("de-DE", { weekday: "long" }).format(date);
    return new Intl.DateTimeFormat("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: date.getFullYear() === now.getFullYear() ? undefined : "2-digit",
    }).format(date);
  }

  _clock(ts) {
    return new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" }).format(new Date(ts));
  }

  _build() {
    this.shadowRoot.innerHTML = `
      <style>${CARD_CSS}</style>
      <ha-card>
        <div class="stage" tabindex="0" role="group" aria-label="Letzte Besuche, mit den Pfeiltasten drehen">
          <div class="space"><div class="ring"><div class="floor"></div></div></div>
          <button class="nav newer" title="Späterer Besuch" aria-label="Späterer Besuch">${ICON_LEFT}</button>
          <button class="nav older" title="Früherer Besuch" aria-label="Früherer Besuch">${ICON_RIGHT}</button>
          <button class="nav log" title="Protokoll" aria-label="Protokoll">${ICON_LOG}</button>
        </div>
        <div class="hint"></div>
      </ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._el = { stage: $(".stage"), space: $(".space"), ring: $(".ring"), hint: $(".hint") };
    this._el.navs = [$(".newer"), $(".older")];
    $(".log").addEventListener("click", () => this._openLog());
    $(".newer").addEventListener("click", () => this._step(-1));
    $(".older").addEventListener("click", () => this._step(1));
    this._addSpin(this._el.stage);
    this._sizer = new ResizeObserver(() => this._fit());
  }

  // Kreis so groß wie möglich in Breite UND Höhe der Karte einpassen.
  // Alle Maße hängen von der Kartenbreite w ab, die Neigung füllt übrige Höhe
  _fit() {
    const W = this._el.stage.clientWidth;
    const H = this._el.stage.clientHeight;
    if (!W || !H) return;
    // Sehr kleine Karte: keine Pfeile über den Bildern
    this._el.stage.classList.toggle("small", W < 280 || H < 200);
    const free = H * 0.92;
    const w = Math.min(W * 0.63, free / (0.3 + 0.77 / this._aspect), free * 0.95 * this._aspect);
    const h = w / this._aspect;
    const R = w * 1.36;
    const sin = Math.max(0.14, Math.min(0.48, (free / w - 0.77 / this._aspect) / 2.1));
    const top = Math.max(0.54 * R * sin + 0.27 * h, h / 2 - R * sin);
    const bottom = R * sin + h / 2;
    this._geo = { w, R };
    const css = this._el.stage.style;
    css.setProperty("--w", `${w}px`);
    css.setProperty("--h", `${h}px`);
    css.setProperty("--r", `${R}px`);
    css.setProperty("--u", `${w / 280}px`);
    this._el.space.style.perspective = `${w * 3.2}px`;
    this._el.space.style.top = `${H / 2 + (top - bottom) / 2}px`;
    this._el.ring.style.transform = `translateZ(${-R}px) rotateX(${(-Math.asin(sin) * 180) / Math.PI}deg)`;
    this._place();
  }

  // Ziehen, Wischen und Mausrad drehen den Kreis. Senkrecht wischen scrollt weiterhin das Dashboard
  _addSpin(el) {
    let drag = null;
    let dragged = false;
    el.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, pos: this._pos, last: e.clientX, time: e.timeStamp, v: 0 };
      dragged = false;
    });
    el.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id || !this._geo || !this._ring.length) return;
      const dx = e.clientX - drag.x;
      if (!dragged) {
        if (Math.abs(dx) < DRAG_PX || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
        dragged = true;
        clearTimeout(this._backTimer);
        // Auch außerhalb der Karte weiterdrehen
        el.setPointerCapture(e.pointerId);
      }
      const perCard = this._geo.R * ((2 * Math.PI) / this._ring.length);
      const dt = Math.max(1, e.timeStamp - drag.time);
      drag.v = drag.v * 0.6 + ((drag.last - e.clientX) / perCard / dt) * 0.4;
      drag.last = e.clientX;
      drag.time = e.timeStamp;
      // Vordere Karte folgt dem Finger
      this._pos = this._goal = drag.pos - dx / perCard;
      this._place();
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      // Schwung nur, wenn der Finger beim Loslassen noch in Bewegung war
      const v = e.timeStamp - drag.time < 80 ? drag.v : 0;
      drag = null;
      if (!dragged) return;
      this._turnTo(Math.round(this._pos + Math.max(-4, Math.min(4, v * 260))));
      // Der Klick folgt sofort auf das Loslassen. Spätere Klicks (z.B. Tastatur) nicht verschlucken
      setTimeout(() => (dragged = false), 50);
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener(
      "click",
      (e) => {
        if (!dragged) return;
        dragged = false;
        e.stopPropagation();
        e.preventDefault();
      },
      true
    );
    let snap = null;
    el.addEventListener(
      "wheel",
      (e) => {
        // Strg + Mausrad ist der Zoom des Browsers
        if (e.ctrlKey || this._ring.length < 2) return;
        e.preventDefault();
        const px = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 33 : 1);
        this._goal += Math.max(-1, Math.min(1, px / 100));
        this._animate();
        clearTimeout(snap);
        snap = setTimeout(() => this._turnTo(Math.round(this._goal)), 160);
      },
      { passive: false }
    );
    el.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      this._step(e.key === "ArrowRight" ? 1 : -1);
    });
  }

  // Waagrecht wischen im Vollbild: ein Bild pro Wischen
  _addSwipe(el, onSwipe) {
    let start = null;
    let swiped = false;
    el.addEventListener("pointerdown", (e) => {
      start = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
      swiped = false;
    });
    el.addEventListener("pointermove", (e) => {
      if (!start || !e.isPrimary) return;
      const dx = e.clientX - start.x;
      if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(e.clientY - start.y)) return;
      swiped = true;
      start = null;
      onSwipe(dx < 0 ? 1 : -1);
    });
    const end = () => {
      start = null;
      // Der Klick folgt sofort auf das Loslassen. Spätere Klicks (z.B. Tastatur) nicht verschlucken
      setTimeout(() => (swiped = false), 50);
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener("pointerleave", end);
    // Nach dem Wischen nicht zusätzlich als Tippen werten
    el.addEventListener(
      "click",
      (e) => {
        if (!swiped) return;
        swiped = false;
        e.stopPropagation();
        e.preventDefault();
      },
      true
    );
  }

  // Neueste zuerst
  _list() {
    return this._presses.slice().reverse();
  }

  _step(dir) {
    this._turnTo(Math.round(this._goal) + dir);
  }

  // Nummer der Karte, die an dieser Stelle vorne steht. Der Kreis hat kein Ende
  _at(pos) {
    const n = this._ring.length;
    return n ? ((Math.round(pos) % n) + n) % n : 0;
  }

  _turnTo(pos) {
    this._goal = pos;
    this._front = this._ring[this._at(pos)] || null;
    this._waitForBack();
    this._animate();
  }

  // Diesen Besuch auf kürzestem Weg nach vorne drehen, ohne Angabe den neuesten
  _setFront(ts) {
    const n = this._ring.length;
    let to = this._ring.indexOf(ts);
    if (to < 0) to = 0;
    this._front = this._ring[to] || null;
    if (n) this._goal = to + n * Math.round((this._goal - to) / n);
    this._waitForBack();
    this._animate();
  }

  // Nach einer Minute ohne Bedienung wieder den neuesten zeigen
  _waitForBack() {
    clearTimeout(this._backTimer);
    if (this.isConnected && this._front !== this._ring[0] && !this._viewer)
      this._backTimer = setTimeout(() => this._setFront(null), BACK_MS);
  }

  _animate() {
    if (this._frame || !this._el || !this.isConnected) return;
    let last = 0;
    const tick = (now) => {
      this._frame = null;
      const rest = this._goal - this._pos;
      // Bei reduzierter Bewegung springt der Kreis, bleibt aber räumlich
      if (Math.abs(rest) < 0.002 || matchMedia("(prefers-reduced-motion: reduce)").matches) this._pos = this._goal;
      else {
        this._pos += rest * (1 - Math.exp(-(last ? Math.min(now - last, 50) : 16) / 130));
        last = now;
        this._frame = requestAnimationFrame(tick);
      }
      this._place();
    };
    this._frame = requestAnimationFrame(tick);
  }

  // Jede Karte an ihren Platz im Raum stellen
  _place() {
    if (!this._geo) return;
    const n = this._ring.length;
    const front = this._at(this._pos);
    this._ring.forEach((ts, i) => {
      const el = this._cards.get(ts);
      if (!el) return;
      const angle = ((i - this._pos) * 360) / n;
      const cos = Math.cos((angle * Math.PI) / 180);
      el.style.transform = `rotateY(${angle}deg) translateZ(${this._geo.R}px)`;
      // Licht kommt von vorne, hinten wird es dunkler
      el.style.setProperty("--dark", (0.5 * (1 - cos) * (cos > 0 ? 1 : 0.55)).toFixed(3));
      el.classList.toggle("front", i === front);
    });
  }

  _render() {
    if (!this._config) return;
    if (!this._el) this._build();
    const id = this._config.entity;
    let hint = "";
    if (!id) hint = "Bitte eine Klingel Entität auswählen.";
    else if (this._hass && !this._hass.states[id]) hint = `Entität nicht gefunden: ${id}`;
    else if (!this._presses.length) hint = "Noch kein Klingeln aufgezeichnet.";
    this._el.hint.textContent = hint;
    this._el.hint.hidden = !hint;
    this._el.stage.hidden = !!hint;
    if (!hint) {
      this._renderRing();
      this._fit();
    }
    if (this._log) this._renderLog();
  }

  _renderRing() {
    if (!this._el || !this.isConnected) return;
    const list = this._list().slice(0, MAX_ENTRIES);
    if (list.join() !== this._ring.join()) {
      const first = !this._ring.length;
      this._ring = list;
      for (const [ts, el] of this._cards) {
        if (list.includes(ts)) continue;
        el.remove();
        this._cards.delete(ts);
      }
      list.forEach((ts) => {
        if (this._cards.has(ts)) return;
        const el = this._makeCard(ts);
        this._cards.set(ts, el);
        this._el.ring.appendChild(el);
      });
      // Beim ersten Anzeigen dreht sich der Kreis einmal kurz herein
      if (first) this._pos = this._goal = -1.5;
      this._setFront(this._front);
    }
    this._el.navs.forEach((el) => (el.hidden = list.length < 2));
    list.forEach((ts) => {
      const el = this._cards.get(ts);
      const day = this._dayName(ts);
      el.querySelectorAll(".day").forEach((d) => (d.textContent = day));
      el.querySelector(".face").setAttribute("aria-label", `${day}, ${this._clock(ts)} Uhr`);
      this._fillCard(el, ts);
    });
    this._dropOld();
  }

  _dropOld() {
    const keep = new Set(this._ring);
    if (this._viewer) keep.add(this._viewer.ts);
    this._dropUrls(keep);
  }

  // Karte mit echter Dicke: Vorderseite, Rückseite und Schichten dazwischen
  _makeCard(ts) {
    const el = document.createElement("div");
    el.className = "visit";
    const when = `<span class="time">${this._esc(this._clock(ts))}</span><span class="day"></span>`;
    el.innerHTML = `<div class="cast"></div>${[-3, -1.5, 0, 1.5, 3]
      .map((z) => `<div class="edge" style="transform:translateZ(calc(var(--u) * ${z}))"></div>`)
      .join("")}
      <button class="face"><span class="none">${ICON_BELL}</span><img alt="" draggable="false" hidden>
        <span class="shade"></span><span class="when">${when}</span><span class="dark"></span></button>
      <div class="back"><span class="when">${when}</span><span class="dark"></span></div>`;
    el.addEventListener("click", () => {
      // Die vordere Karte geht ins Vollbild, jede andere dreht sich erst nach vorne
      if (this._ring[this._at(this._goal)] === ts) this._openViewer(ts);
      else this._setFront(ts);
    });
    return el;
  }

  _fillCard(el, ts) {
    if (!this._images.has(ts) || !this._entryId || el.dataset.state) return;
    el.dataset.state = "loading";
    this._imageUrl(ts).then(
      (url) => {
        el.dataset.state = "done";
        if (!url) return;
        const img = el.querySelector("img");
        img.onload = () => this._setAspect(ts, img);
        img.src = url;
        img.hidden = false;
      },
      // Beim nächsten Zeichnen noch einmal versuchen
      () => delete el.dataset.state
    );
  }

  // Karten bekommen das Seitenverhältnis der Kamera, auch hochkant
  _setAspect(ts, img) {
    if (this._aspectFrom && this._aspectFrom > ts) return;
    this._aspectFrom = ts;
    const aspect = Math.max(0.7, Math.min(1.78, img.naturalWidth / img.naturalHeight || 1.6));
    if (Math.abs(aspect - this._aspect) < 0.01) return;
    this._aspect = aspect;
    this._fit();
  }

  // ------------------------------------------------- Gespeichertes Bild im Vollbild

  _openViewer(ts) {
    this._closeViewer();
    const box = document.createElement("div");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Kamerabild");
    // Eigener Schattenbaum, damit Stile von Karte und Seite sich nicht stören
    box.attachShadow({ mode: "open" }).innerHTML = `
      <style>${VIEWER_CSS}</style>
      <div class="view">
        <div class="msg"></div>
        <img hidden draggable="false">
        <div class="when"><span class="time"></span><span class="day"></span></div>
        <button class="close" aria-label="Schließen">${ICON_CLOSE}</button>
        <button class="newer" aria-label="Späterer Besuch">${ICON_LEFT}</button>
        <button class="older" aria-label="Früherer Besuch">${ICON_RIGHT}</button>
      </div>`;
    box.style.cssText = "position:fixed;inset:0;z-index:99999;";
    const $ = (s) => box.shadowRoot.querySelector(s);
    const go = (dir) => {
      const next = this._neighbour(dir);
      if (next) this._showInViewer(next);
    };
    $(".view").addEventListener("click", () => this._closeViewer());
    $(".newer").addEventListener("click", (e) => (e.stopPropagation(), go(-1)));
    $(".older").addEventListener("click", (e) => (e.stopPropagation(), go(1)));
    this._addSwipe($(".view"), go);
    const onKey = (e) => {
      if (e.key === "Escape") this._closeViewer();
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "ArrowRight") go(1);
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(box);
    this._viewer = { box, $, onKey, ts };
    this._showInViewer(ts);
    $(".close").focus({ preventScroll: true });
  }

  // Nächster Besuch mit Bild in dieser Richtung (1 = früher, -1 = später)
  _neighbour(dir) {
    const ts = this._viewer.ts;
    const list = this._list().filter((t) => this._images.has(t));
    return dir > 0 ? list.find((t) => t < ts) : list.reverse().find((t) => t > ts);
  }

  _showInViewer(ts) {
    const { $ } = this._viewer;
    this._viewer.ts = ts;
    this._dropOld();
    // Der Kreis dreht mit, ältere Besuche aus dem Protokoll stehen nicht darauf
    if (this._ring.includes(ts)) this._setFront(ts);
    const img = $("img");
    const msg = $(".msg");
    const say = (text) => {
      msg.textContent = text;
      img.hidden = true;
      img.removeAttribute("src");
    };
    const day = this._dayName(ts);
    const name = this._config.name && this._config.name !== DEFAULT_NAME ? this._config.name : "";
    $(".time").textContent = this._clock(ts);
    $(".day").textContent = name ? `${day} · ${name}` : day;
    img.alt = `Kamerabild ${day}, ${this._clock(ts)} Uhr`;
    $(".newer").hidden = !this._neighbour(-1);
    $(".older").hidden = !this._neighbour(1);
    if (!this._images.has(ts) || !this._entryId) {
      say("Zu diesem Klingeln ist kein Bild gespeichert.");
      return;
    }
    say("Bild wird geladen");
    const current = () => this._viewer && this._viewer.$ === $ && this._viewer.ts === ts;
    this._imageUrl(ts).then(
      (url) => {
        if (!current()) return;
        if (!url) {
          say("Bild nicht mehr vorhanden.");
          return;
        }
        img.src = url;
        img.hidden = false;
        msg.textContent = "";
      },
      () => current() && say("Bild konnte nicht geladen werden.")
    );
  }

  _closeViewer() {
    if (!this._viewer) return;
    const { box, onKey, ts } = this._viewer;
    document.removeEventListener("keydown", onKey, true);
    box.remove();
    this._viewer = null;
    if (!this.isConnected) return;
    // Der Kreis steht danach bei dem Besuch, der zuletzt zu sehen war
    this._setFront(this._ring.includes(ts) ? ts : this._front);
    this._dropOld();
    const card = this._cards.get(this._front);
    const el = card && card.querySelector(".face");
    if (el && !this._log) el.focus({ preventScroll: true });
  }

  _openLog() {
    this._closeLog();
    const log = document.createElement("div");
    log.style.cssText =
      "position:fixed;inset:0;z-index:99998;background:rgba(0,0,0,0.5);" +
      "display:flex;align-items:center;justify-content:center;";
    log.addEventListener("click", (e) => {
      if (e.target === log) this._closeLog();
    });
    this._escHandler = (e) => {
      if (e.key === "Escape") this._closeLog();
    };
    document.addEventListener("keydown", this._escHandler);
    document.body.appendChild(log);
    this._log = log;
    this._renderLog();
  }

  _renderLog() {
    if (!this._log) return;
    const period = PERIODS.find((p) => p.key === this._period) || PERIODS[0];
    const from = Date.now() - period.days * 86400000;
    const list = this._presses.filter((ts) => ts >= from).reverse();
    const tabs = PERIODS.map(
      (p) =>
        `<button class="tab${p.key === period.key ? " active" : ""}" data-period="${p.key}">${p.label}</button>`
    ).join("");
    const own = this._config.name && this._config.name !== DEFAULT_NAME ? `: ${this._config.name}` : "";
    const title = `Klingelprotokoll${own}`;
    const scroll = this._log.querySelector("ul");
    const scrollTop = scroll ? scroll.scrollTop : 0;

    this._log.innerHTML = `
      <style>
        .dcl { background: var(--card-background-color, #fff); color: var(--primary-text-color, #000);
          border-radius: 12px; width: min(420px, 92vw); max-height: 80vh; display: flex;
          flex-direction: column; padding: 12px 14px; font-family: var(--paper-font-body1_-_font-family, inherit);
          box-shadow: 0 4px 20px rgba(0,0,0,0.4); }
        .dcl .top { display: flex; align-items: center; }
        .dcl .top b { flex: 1; }
        .dcl .x { background: none; border: none; font-size: 1.4em; cursor: pointer; color: inherit; line-height: 1; }
        .dcl .tabs { display: flex; gap: 6px; margin: 10px 0 6px; flex-wrap: wrap; }
        .dcl .tab { font: inherit; font-size: 0.9em; cursor: pointer; border-radius: 14px; padding: 4px 12px;
          border: 1px solid var(--primary-color, #03a9f4); background: none; color: var(--primary-color, #03a9f4); }
        .dcl .tab.active { background: var(--primary-color, #03a9f4); color: var(--text-primary-color, #fff); }
        .dcl ul { list-style: none; margin: 0; padding: 0; overflow-y: auto; }
        .dcl li { display: flex; align-items: center; gap: 8px; padding: 4px 0;
          border-bottom: 1px solid var(--divider-color, #ddd); font-size: 0.9em; }
        .dcl li .d { flex: 1; }
        .dcl .cam { width: 24px; height: 24px; background: none; border: none; padding: 0;
          cursor: pointer; line-height: 0; color: var(--primary-color, #03a9f4); }
        .dcl .cam ha-icon { --mdc-icon-size: 20px; }
        .dcl li:last-child { border-bottom: none; }
      </style>
      <div class="dcl">
        <div class="top"><b>${this._esc(title)}</b><button class="x" data-action="close" title="Schließen">&times;</button></div>
        <div class="tabs">${tabs}</div>
        <ul>${
          list.length
            ? list.map((ts) => this._row(ts)).join("")
            : `<li><span>Kein Klingeln in diesem Zeitraum.</span></li>`
        }</ul>
      </div>`;

    const ul = this._log.querySelector("ul");
    if (ul) ul.scrollTop = scrollTop;
    this._log.querySelector("[data-action='close']").addEventListener("click", () => this._closeLog());
    this._log.querySelectorAll("[data-period]").forEach((el) =>
      el.addEventListener("click", () => {
        this._period = el.dataset.period;
        const u = this._log.querySelector("ul");
        if (u) u.scrollTop = 0;
        this._renderLog();
      })
    );
    this._log.querySelectorAll("[data-img]").forEach((el) =>
      el.addEventListener("click", () => this._openViewer(Number(el.dataset.img)))
    );
  }

  _closeLog() {
    if (this._escHandler) {
      document.removeEventListener("keydown", this._escHandler);
      this._escHandler = null;
    }
    if (this._log) {
      this._log.remove();
      this._log = null;
    }
  }

  getCardSize() {
    return 8;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 3, rows: 7, min_rows: 3 };
  }
}

if (!customElements.get("doorbell-camera-card-by-lutarym")) {
  customElements.define("doorbell-camera-card-by-lutarym", DoorbellCameraCard);
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: "doorbell-camera-card-by-lutarym",
  name: "Doorbell Camera Card by Lutarym",
  description: "Zeigt, wer wann geklingelt hat, mit Kamerabild im Vollbild.",
});

console.info(`Doorbell Camera Card by Lutarym ${VERSION}`);
