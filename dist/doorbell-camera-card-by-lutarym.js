/* Doorbell Camera Card by Lutarym für Home Assistant
 * Version 1.1.0
 * Zeigt die letzten Besuche als "Zeittunnel": der neueste vorne, frühere dahinter.
 * Antippen öffnet das gespeicherte Bild im Vollbild, waagrecht wischen blättert.
 * Bei einem Klingeln erscheint das Kamerabild im Vollbild.
 * Mit der Integration "Event Snapshot Recorder by Lutarym" werden zusätzlich
 * Kamerabilder gespeichert und auf den Karten angezeigt.
 */

const VERSION = "1.1.0";
const HISTORY_DAYS = 365;
const MAX_ENTRIES = 5;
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

const STAGE_MAX = 560;
const SWIPE_PX = 45;
const BACK_MS = 60000;

const svg = (path) =>
  `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const ICON_LOG = svg('<path d="M3.5 12a8.5 8.5 0 1 0 2.7-6.2L3.5 8.3M3.5 3.8v4.5H8M12 7.5V12l3 2"/>');
const ICON_CLOSE = svg('<path d="M5 5l14 14M19 5L5 19"/>');
const ICON_LEFT = svg('<path d="M15 5l-7 7 7 7"/>');
const ICON_RIGHT = svg('<path d="M9 5l7 7-7 7"/>');
const ICON_BELL = svg('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4"/>');

// Schrift "Sora" (Ausschnitt), Copyright 2019 The Sora Project Authors,
// SIL Open Font License 1.1, siehe docs/OFL-Sora.txt
const FONT_NAME = "Lutarym Doorbell Sora";
const FONT_DATA =
  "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";
let fontLoaded = false;

function loadFont() {
  if (fontLoaded || typeof FontFace === "undefined") return;
  fontLoaded = true;
  // Schriften gelten nur auf Ebene des Dokuments, nicht im Schattenbaum
  const font = new FontFace(FONT_NAME, `url(data:font/woff2;base64,${FONT_DATA})`, { weight: "500" });
  document.fonts.add(font);
  font.load().catch(() => {});
}

const WHEN_CSS = `
  .when { position: absolute; display: flex; align-items: baseline; line-height: 1.15; pointer-events: none;
    font-family: "${FONT_NAME}", var(--ha-font-family-body, sans-serif); font-weight: 500; }
  .time { letter-spacing: -0.04em; }
  [hidden] { display: none !important; }
  button { font: inherit; color: inherit; border: 0; margin: 0; padding: 0; cursor: pointer;
    -webkit-tap-highlight-color: transparent; }
  button:focus-visible { outline: 3px solid #fff; outline-offset: -5px; }`;

const CARD_CSS = `${WHEN_CSS}
  :host { display: block; }
  ha-card { overflow: hidden; color: #fff; background: linear-gradient(#0a0c10, #222833); }
  .hint { padding: 28px 24px; font-size: 16px; line-height: 1.4; }
  .stage { position: relative; overflow: hidden; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
  .tunnel { position: absolute; left: 0; top: 0; width: 480px; height: 600px; transform-origin: 0 0; }
  .visit { position: absolute; left: 20px; width: 440px; height: 346px; border-radius: 26px; overflow: hidden;
    background: linear-gradient(#39424f, #1b2028); transform-origin: 50% 0; text-align: left;
    box-shadow: 0 -14px 34px -6px rgba(0,0,0,0.6);
    transition: top 0.6s cubic-bezier(.3,.8,.2,1), transform 0.6s cubic-bezier(.3,.8,.2,1), opacity 0.4s; }
  .visit::after { content: ""; position: absolute; inset: 0; border-radius: inherit;
    box-shadow: inset 0 0 0 1px rgba(255,255,255,0.2); }
  .visit.off { opacity: 0; pointer-events: none; }
  .visit img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 30%; }
  .none { position: absolute; inset: 0; display: grid; place-items: center; color: rgba(255,255,255,0.35); }
  .none svg { width: 72px; height: 72px; stroke-width: 1.4; }
  .fog { position: absolute; inset: 0; background: #0a0c10; transition: opacity 0.6s; }
  .shade { position: absolute; left: 0; right: 0; top: 0; height: 120px;
    background: linear-gradient(rgba(8,10,14,0.62), rgba(8,10,14,0)); }
  .visit .when { left: 22px; right: 22px; top: 16px; justify-content: space-between; }
  .visit .time { font-size: 36px; }
  .visit .day { font-size: 19px; }
  .log { position: absolute; right: 6px; top: 6px; width: 44px; height: 44px; border-radius: 50%; z-index: 9;
    display: grid; place-items: center; background: none; }
  @media (prefers-reduced-motion: reduce) { .visit, .fog { transition: none; } }`;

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
    // Zeitstempel -> Element im Zeittunnel
    this._cards = new Map();
    // Zeitstempel -> Promise mit der lokalen Adresse des Bildes
    this._urls = new Map();
    this._front = null;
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

  // ----------------------------------------------------------- Zeittunnel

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
    loadFont();
    this.shadowRoot.innerHTML = `
      <style>${CARD_CSS}</style>
      <ha-card>
        <div class="stage">
          <div class="tunnel"></div>
          <button class="log" title="Protokoll" aria-label="Protokoll">${ICON_LOG}</button>
        </div>
        <div class="hint"></div>
      </ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._el = { stage: $(".stage"), tunnel: $(".tunnel"), log: $(".log"), hint: $(".hint") };
    this._el.log.addEventListener("click", () => this._openLog());
    this._addSwipe(this._el.stage, (dir) => this._step(dir));
    this._sizer = new ResizeObserver(() => this._fit());
  }

  // Entwurf ist 480 x 600 groß und wird auf die Breite der Karte gebracht
  _fit() {
    const width = this._el.stage.clientWidth;
    if (!width) return;
    const scale = Math.min(width, STAGE_MAX) / 480;
    this._el.stage.style.height = `${600 * scale}px`;
    this._el.tunnel.style.transform = `translateX(${(width - 480 * scale) / 2}px) scale(${scale})`;
  }

  // Waagrecht wischen blättert, senkrecht scrollt weiterhin das Dashboard
  _addSwipe(el, onSwipe, once) {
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
      // Im Zeittunnel blättert Weiterziehen weiter, im Vollbild gilt ein Bild pro Wischen
      start = once ? null : { x: e.clientX, y: e.clientY };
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

  _step(dir) {
    const list = this._list();
    const at = Math.max(0, list.indexOf(this._front));
    this._setFront(list[Math.max(0, Math.min(list.length - 1, at + dir))]);
  }

  // Neueste zuerst
  _list() {
    return this._presses.slice().reverse();
  }

  // Welcher Besuch vorne steht. Nach einer Minute ohne Bedienung wieder der neueste
  _setFront(ts) {
    clearTimeout(this._backTimer);
    this._front = ts;
    if (ts && ts !== this._presses[this._presses.length - 1] && !this._viewer)
      this._backTimer = setTimeout(() => this._setFront(null), BACK_MS);
    this._renderTunnel();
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
      this._fit();
      this._renderTunnel();
    }
    if (this._log) this._renderLog();
  }

  _renderTunnel() {
    if (!this._el || !this.isConnected) return;
    const list = this._list();
    let front = list.indexOf(this._front);
    if (front < 0) front = 0;
    const from = Math.max(0, front - 1);
    const shown = list.slice(from, front + MAX_ENTRIES);

    for (const [ts, el] of this._cards) {
      if (shown.includes(ts)) continue;
      el.remove();
      this._cards.delete(ts);
    }

    shown.forEach((ts, n) => {
      const q = from + n - front;
      let y;
      let scale = 1;
      let fog = 0;
      if (q < 0) {
        // Jüngere Besuche rutschen nach vorne unten weg
        y = 540;
        fog = 0.15;
      } else if (front === 0) {
        y = [322, 238, 162, 92, 28][q];
        scale = 1 - q * 0.055;
        fog = q * 0.11;
      } else {
        y = 176 - q * 52;
        scale = 1 - q * 0.055;
        fog = q ? 0.2 + q * 0.1 : 0;
      }
      let el = this._cards.get(ts);
      if (!el) {
        el = this._makeCard(ts);
        this._cards.set(ts, el);
      }
      // Reihenfolge im Dokument bleibt die der Zeit, damit die Tabulatortaste logisch läuft
      if (this._el.tunnel.children[n] !== el) this._el.tunnel.insertBefore(el, this._el.tunnel.children[n] || null);
      el.style.top = `${y}px`;
      el.style.transform = `scale(${scale})`;
      el.style.zIndex = String(MAX_ENTRIES + 1 - q);
      // Karten, die hinten aus dem Bild ragen, ausblenden
      el.classList.toggle("off", y < 0);
      el.querySelector(".fog").style.opacity = String(fog);
      const day = this._dayName(ts);
      el.querySelector(".day").textContent = day;
      el.setAttribute("aria-label", `${day}, ${this._clock(ts)} Uhr, Bild im Vollbild öffnen`);
      this._fillCard(el, ts);
    });

    const keep = new Set(shown);
    if (this._viewer) keep.add(this._viewer.ts);
    this._dropUrls(keep);
  }

  _makeCard(ts) {
    const el = document.createElement("button");
    el.className = "visit";
    el.innerHTML = `<span class="none">${ICON_BELL}</span><img alt="" draggable="false" hidden>
      <span class="fog"></span><span class="shade"></span>
      <span class="when"><span class="time">${this._esc(this._clock(ts))}</span><span class="day"></span></span>`;
    el.addEventListener("click", () => this._openViewer(ts));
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
        img.src = url;
        img.hidden = false;
      },
      // Beim nächsten Zeichnen noch einmal versuchen
      () => delete el.dataset.state
    );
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
    this._addSwipe($(".view"), go, true);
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
    this._setFront(ts);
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
    // Karte steht danach bei dem Besuch, der zuletzt zu sehen war
    this._setFront(ts);
    const el = this._cards.get(ts);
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
    return 10;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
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
