// Kleiner Electron-Harness: laedt eine Testseite ueber einen lokalen
// HTTP-Server (damit ES-Module ohne file://-CORS laden) und gibt das
// Ergebnis von window.__INVTEST__ als Exit-Code aus.
const { app, BrowserWindow, screen } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = process.env.INV_ROOT || 'C:\\Users\\FreakItOut\\Documents\\Destiny 2 Tool';
const TEMP = __dirname;
const LOG = path.join(TEMP, 'run.log');
const OUT = path.join(TEMP, 'result.json');

fs.writeFileSync(LOG, '');
function log(line) {
  fs.appendFileSync(LOG, `[${new Date().toISOString()}] ${line}\n`);
}

process.on('uncaughtException', (error) => log('UNCAUGHT ' + (error && error.stack)));
app.commandLine.appendSwitch('no-sandbox');
app.disableHardwareAcceleration();

// --- Deterministische visuelle Aufnahmen ------------------------------
// Nur für die Screenshot-/Audit-Pfade (INV_SCREENSHOT, INV_PAGE_SHOTS,
// INV_DIALOG_SHOTS, INV_TV_AUDIT, INV_TV_PROBE) aktiv. Normale E2E-Läufe
// (INVTEST) bleiben bei der echten Uhr und der echten Fenstergröße, damit
// zeitabhängige Prüfungen unverändert laufen. INV_FAIL_SHOT bleibt im
// normalen E2E-Pfad ebenfalls unverändert; die Fehleraufnahme wird nur
// während der Aufnahme auf die feste Inhaltsgröße emuliert.
// Fester Device-Scale-Faktor 1: unabhängig von der DPI-Skalierung des
// Hosts (z. B. 125 %/150 % lokal vs. 100 % auf einem CI-Runner).
const VISUAL_CAPTURE = Boolean(process.env.INV_SCREENSHOT || process.env.INV_PAGE_SHOTS || process.env.INV_DIALOG_SHOTS);
const DETERMINISTIC_DISPLAY = VISUAL_CAPTURE || Boolean(process.env.INV_TV_AUDIT || process.env.INV_TV_PROBE);
if (DETERMINISTIC_DISPLAY) app.commandLine.appendSwitch('force-device-scale-factor', '1');
// Feste Inhaltsgröße für Snapshots/Audits (entspricht der bisherigen
// Fenstergröße 1400×900 inkl. Rahmen bei 100 % Skalierung: 1384×835).
const VISUAL_CONTENT_WIDTH = 1384;
const VISUAL_CONTENT_HEIGHT = 835;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

function resolveFile(urlPath) {
  if (urlPath === '/' || urlPath === '/index.html') return path.join(TEMP, 'index.html');
  if (urlPath.startsWith('/__test/')) return path.join(TEMP, urlPath.slice('/__test/'.length));
  return path.join(ROOT, urlPath);
}

const server = http.createServer((req, res) => {
  const clean = decodeURIComponent(String(req.url || '/').split('?')[0]);
  const file = resolveFile(clean);
  if (!file.startsWith(TEMP) && !file.startsWith(ROOT)) { res.writeHead(403); res.end('no'); return; }
  fs.readFile(file, (error, buffer) => {
    if (error) { log('404 ' + clean); res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(buffer);
  });
});

let finished = false;
function finish(code, info) {
  if (finished) return;
  finished = true;
  try { fs.writeFileSync(OUT, JSON.stringify(info, null, 2)); } catch (error) { /* egal */ }
  log('FINISH ' + code + ' ' + JSON.stringify(info));
  try { server.close(); } catch (error) { /* egal */ }
  app.exit(code);
}

setTimeout(() => finish(1, { ok: false, error: 'Watchdog: kein Ergebnis nach 130s' }), 130000);

// --- Deterministische visuelle Aufnahmen ------------------------------
// Nur für die Screenshot-Pfade (INV_SCREENSHOT, INV_PAGE_SHOTS,
// INV_DIALOG_SHOTS) aktiv. Normale E2E-Läufe (INVTEST) bleiben bei der
// echten Uhr, damit zeitabhängige Prüfungen unverändert laufen.
// VISUAL_CAPTURE wird oben bereits definiert (vor app ready, für den
// Device-Scale-Switch).
const FROZEN_NOW_ISO = '2026-12-01T12:00:00Z';
// Friert Date (new Date()/Date.now()) auf einen festen Zeitpunkt ein und
// setzt performance.now() auf 0, damit auch Laufzeitangaben (z. B. die
// Picker-Berechnungsdauer) reproduzierbar sind. setTimeout/setInterval
// bleiben echt, damit die Oberfläche weiter rendert.
const FREEZE_CLOCK_SOURCE = `(() => {
  if (window.__d2FrozenClock) return window.__d2FrozenClock;
  const FIXED = Date.parse('${FROZEN_NOW_ISO}');
  const RealDate = Date;
  function FrozenDate(...args) {
    if (!new.target) return new RealDate(FIXED).toString();
    if (args.length === 0) return new RealDate(FIXED);
    return new RealDate(...args);
  }
  FrozenDate.prototype = RealDate.prototype;
  FrozenDate.now = () => FIXED;
  FrozenDate.parse = RealDate.parse;
  FrozenDate.UTC = RealDate.UTC;
  Object.setPrototypeOf(FrozenDate, RealDate);
  window.Date = FrozenDate;
  try { performance.now = () => 0; } catch (error) { /* egal */ }
  window.__d2FrozenClock = FIXED;
  return FIXED;
})()`;

async function freezeClock(win) {
  await win.webContents.executeJavaScript(FREEZE_CLOCK_SOURCE).catch(() => {});
  // Mindestens ein 1-s-Intervall (Uhr/Countdown) mit fester Zeit ticken lassen.
  await new Promise((resolve) => setTimeout(resolve, 1100));
  log('frozen-clock ' + FROZEN_NOW_ISO);
}

// Offscreen-Fenster haben kein natives OS-Fenster, das beim show() den
// Dokumentfokus erhält. Ohne Dokumentfokus lösen fokussierte Elemente
// (z. B. Picker-Ziele im TV-Probe) keine focusin-Events aus. Deshalb im
// deterministischen Pfad explizit WebContents-Fokus setzen.
function showForCapture(win) {
  win.show();
  if (!DETERMINISTIC_DISPLAY) return;
  try {
    win.focus();
    win.webContents.focus();
  } catch (error) {
    log('focus-fehler ' + (error && error.message));
  }
}

// Aufnahme mit fester Inhaltsgröße (1384×835) über das DevTools-Protokoll:
// Der feste Viewport wird unabhängig von der Fenster-/Displaygröße des
// Hosts emuliert und die Seite entsprechend gelayoutet. Im normalen
// E2E-Pfad (INVTEST) bleibt alles unverändert; für INV_FAIL_SHOT wird die
// Emulation nur während der Fehleraufnahme kurz gesetzt und danach wieder
// entfernt.
let fixedViewportDebugger = null;

function attachDebugger(win) {
  const debuggerApi = win.webContents.debugger;
  if (debuggerApi.isAttached()) return debuggerApi;
  try {
    debuggerApi.attach('1.3');
    return debuggerApi;
  } catch (error) {
    log('debugger-attach-fehler ' + (error && error.message));
    return debuggerApi.isAttached() ? debuggerApi : null;
  }
}

async function applyFixedViewport(debuggerApi) {
  await debuggerApi.sendCommand('Emulation.setDeviceMetricsOverride', {
    width: VISUAL_CONTENT_WIDTH,
    height: VISUAL_CONTENT_HEIGHT,
    deviceScaleFactor: 1,
    mobile: false
  });
}

async function clearFixedViewport(debuggerApi) {
  try { await debuggerApi.sendCommand('Emulation.clearDeviceMetricsOverride'); } catch (error) { /* egal */ }
}

async function cdpScreenshot(debuggerApi) {
  const shot = await debuggerApi.sendCommand('Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
    captureBeyondViewport: false,
    clip: { x: 0, y: 0, width: VISUAL_CONTENT_WIDTH, height: VISUAL_CONTENT_HEIGHT, scale: 1 }
  });
  if (!shot || typeof shot.data !== 'string') throw new Error('keine Bilddaten');
  return Buffer.from(shot.data, 'base64');
}

// Richtet den festen 1384×835-Viewport (DSF 1) ein, bevor die eigentliche
// Testseite geladen wird. So laufen auch alle Interaktionen, DOM-Messungen
// und Picker-/Tooltip-Prüfungen bereits im selben Layout wie die Snapshots.
async function setupFixedViewport(win) {
  await win.loadURL('about:blank').catch((error) => log('blank-ladefehler ' + (error && error.message)));
  const debuggerApi = attachDebugger(win);
  if (!debuggerApi) return null;
  try {
    await applyFixedViewport(debuggerApi);
    const size = await win.webContents.executeJavaScript('innerWidth + "x" + innerHeight + " dpr=" + devicePixelRatio').catch(() => null);
    log('fixed-viewport ' + VISUAL_CONTENT_WIDTH + 'x' + VISUAL_CONTENT_HEIGHT + ' actual=' + size);
    return debuggerApi;
  } catch (error) {
    log('fixed-viewport-fehler ' + (error && error.message));
    try { debuggerApi.detach(); } catch (detachError) { /* egal */ }
    return null;
  }
}

async function captureFixedSizeTemporary(win, label) {
  const debuggerApi = win.webContents.debugger;
  let attached = false;
  let weAttached = false;
  try {
    try {
      debuggerApi.attach('1.3');
      weAttached = true;
    } catch (error) {
      if (!debuggerApi.isAttached()) throw error;
    }
    attached = debuggerApi.isAttached();
    await applyFixedViewport(debuggerApi);
    await new Promise((resolve) => setTimeout(resolve, 300));
    return await cdpScreenshot(debuggerApi);
  } catch (error) {
    log((label || 'capture') + '-emulationsfehler ' + (error && error.message));
    const image = await win.webContents.capturePage();
    return image.toPNG();
  } finally {
    if (attached) {
      await clearFixedViewport(debuggerApi);
      if (weAttached) {
        try { debuggerApi.detach(); } catch (error) { /* egal */ }
      }
    }
  }
}

async function captureSnapshot(win, label) {
  if (DETERMINISTIC_DISPLAY) {
    if (fixedViewportDebugger && fixedViewportDebugger.isAttached()) {
      try {
        return await cdpScreenshot(fixedViewportDebugger);
      } catch (error) {
        log((label || 'capture') + '-cdp-fehler ' + (error && error.message));
      }
    } else {
      return await captureFixedSizeTemporary(win, label);
    }
    const image = await win.webContents.capturePage();
    return image.toPNG();
  }
  return await captureFixedSizeTemporary(win, label);
}

// Zeichnet die aktive Werkzeugseite mit eingefrorener Uhr neu (setzt
// "Stand hh:mm", Reset-/Daily-Timer und Relativzeiten zurück) und
// berechnet im Builds-Ansicht den Rüstungs-Picker neu, damit auch
// dessen Zeitstempel/Dauer stabil sind.
async function refreshToolsWithFrozenClock(win, { picker = false } = {}) {
  const info = await win.webContents.executeJavaScript(`(async () => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const current = window.__toolsRenderView || 'overview';
    let button = document.querySelector('[data-tool-view="' + current + '"]');
    if (!button) {
      document.querySelector('.dinv-tab[data-tab="tools"]')?.click();
      for (let i = 0; i < 60 && !document.querySelector('[data-tool-view]'); i += 1) await wait(50);
      button = document.querySelector('[data-tool-view="' + current + '"]') || document.querySelector('[data-tool-view="overview"]');
    }
    if (button) button.click();
    await wait(200);
    const view = window.__toolsRenderView || current;
    let pickerResult = false;
    if (${picker ? 'true' : 'false'} && view === 'builds') {
      const find = document.querySelector('[data-picker-find]');
      if (find) {
        find.click();
        for (let i = 0; i < 60 && document.querySelector('.armor-picker') && !document.querySelector('.picker-best'); i += 1) await wait(50);
        await wait(120);
        pickerResult = Boolean(document.querySelector('.picker-best'));
      }
    }
    return { view, pickerResult };
  })()`).catch(() => null);
  log('refreshed-tools ' + JSON.stringify(info));
}

app.whenReady().then(() => {
  server.listen(0, '127.0.0.1', async () => {
  const port = server.address().port;
  log('server ' + port);
  const displays = screen.getAllDisplays();
  const rightScreen = displays.filter((display) => display.bounds.x > 0).sort((a, b) => b.bounds.x - a.bounds.x)[0] || displays[displays.length - 1];
  const screenBounds = (rightScreen && rightScreen.bounds) || { x: 0, y: 0, width: 1400, height: 900 };
  const windowOptions = DETERMINISTIC_DISPLAY
    ? {
        // Offscreen-Fenster (OSR) ist nicht an die Display-/Arbeitsfläche
        // des Hosts gebunden und wird nicht auf die Tracking-Größe eines
        // kleinen virtuellen Runners (z. B. 1024×768) begrenzt.
        // Keine x/y-Ableitung aus screenBounds: die Snapshot-Ausgabe hängt
        // weder von Bildschirmgröße noch -position ab.
        useContentSize: true,
        width: VISUAL_CONTENT_WIDTH,
        height: VISUAL_CONTENT_HEIGHT,
        show: false,
        webPreferences: { offscreen: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
      }
    : {
        x: Math.round(screenBounds.x + 20),
        y: Math.round(screenBounds.y + 20),
        width: Math.min(1400, screenBounds.width - 40),
        height: Math.min(900, screenBounds.height - 40),
        show: false,
        webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
      };
  const win = new BrowserWindow(windowOptions);
  win.webContents.on('console-message', (...args) => {
    let level = 0;
    let message = '';
    if (args[0] && typeof args[0] === 'object' && 'message' in args[0]) {
      level = Number(args[0].level) || 0;
      message = String(args[0].message || '');
    } else {
      level = Number(args[1]) || 0;
      message = String(args[2] || '');
    }
    log(`page:${level} ${message}`);
  });
  win.webContents.on('did-fail-load', (event, code, description, url) => log(`did-fail-load ${code} ${description} ${url}`));
  win.webContents.on('render-process-gone', (event, details) => log('render-process-gone ' + JSON.stringify(details)));
  if (VISUAL_CAPTURE) {
    // Reproduzierbare Ausgangslage: kein alter LocalStorage-Zustand und
    // keine externen Netzwerkbilder (Bungie-Icons), die je nach Netz
    // geladen oder als Fehlerbild dargestellt werden.
    try { await win.webContents.session.clearStorageData({ storages: ['localstorage'] }); } catch (error) { log('clear-storage-fehler ' + (error && error.message)); }
    try {
      win.webContents.session.webRequest.onBeforeRequest((details, callback) => {
        const url = String(details.url || '');
        const local = url.startsWith(`http://127.0.0.1:${port}/`) || url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('file:') || url.startsWith('devtools:');
        callback({ cancel: !local });
      });
    } catch (error) { log('block-netz-fehler ' + (error && error.message)); }
  }
  if (DETERMINISTIC_DISPLAY) fixedViewportDebugger = await setupFixedViewport(win);
  try {
    await win.loadURL(`http://127.0.0.1:${port}/__test/index.html`);
    log('loaded');
  } catch (error) {
    log('loadURL-Fehler ' + (error && error.message));
  }
  const deadline = Date.now() + 110000;
  let result = null;
  while (Date.now() < deadline) {
    result = await win.webContents.executeJavaScript('window.__INVTEST__ || null').catch(() => null);
    if (result) break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  if (VISUAL_CAPTURE && result && result.ok) {
    // Erst NACH dem E2E-Lauf einfrieren, damit INVTEST-Zeitprüfungen
    // weiterhin mit der echten Uhr laufen.
    await freezeClock(win);
    await refreshToolsWithFrozenClock(win, { picker: true });
  }
  if (process.env.INV_SCREENSHOT) {
    try {
      showForCapture(win);
      await new Promise((resolve) => setTimeout(resolve, 700));
      const png = await captureSnapshot(win, 'screenshot');
      fs.writeFileSync(process.env.INV_SCREENSHOT, png);
      log('screenshot ' + process.env.INV_SCREENSHOT);
    } catch (error) {
      log('screenshot-fehler ' + (error && error.message));
    }
  }
  if (process.env.INV_PAGE_SHOTS && result && result.ok) {
    try {
      const dir = process.env.INV_PAGE_SHOTS;
      fs.mkdirSync(dir, { recursive: true });
      showForCapture(win);
      await win.webContents.executeJavaScript("document.querySelector('#inventoryBtn')?.click(); true").catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 600));
      // Reste aus dem E2E-Lauf (Popup, Tooltip, Toast) entfernen, damit
      // die Seitenaufnahmen reproduzierbar sind.
      await win.webContents.executeJavaScript(`(() => {
        document.querySelectorAll('.inv-popup-close').forEach((button) => button.click());
        document.querySelectorAll('.cmd-palette:not(.hidden) [aria-label="Schließen"]').forEach((button) => button.click());
        document.querySelectorAll('.inventory-tooltip.show, .vc-tooltip.show, #armorPickerTooltip.show, #toolsXurTooltip.show, .picker-tooltip.show').forEach((tip) => {
          tip.classList.remove('show');
          tip.innerHTML = '';
        });
        return true;
      })()`).catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 400));
      // Optional TV-Modus für die Aufnahmen (INV_TV_MODE=1).
      if (process.env.INV_TV_MODE === '1') {
        await win.webContents.executeJavaScript("document.querySelectorAll('.inv-popup-close').forEach((b) => b.click()); document.querySelectorAll('.cmd-palette:not(.hidden) [aria-label=\"Schließen\"]').forEach((b) => b.click()); document.body.classList.add('tv-mode'); document.body.style.zoom = '1.25'; document.body.style.setProperty('--ui-zoom', '1.25'); true").catch(() => {});
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      for (const view of ['overview', 'builds', 'week', 'collection', 'vendor']) {
        await win.webContents.executeJavaScript("(async () => { document.querySelector('.dinv-tab[data-tab=\"tools\"]')?.click(); for (let i = 0; i < 60 && !document.querySelector('[data-tool-view]'); i += 1) await new Promise((r) => setTimeout(r, 50)); document.querySelector('[data-tool-view=\"" + view + "\"]')?.click(); return true; })()").catch(() => {});
        await new Promise((resolve) => setTimeout(resolve, 800));
        if (view === 'vendor') {
          // Händler-Abrufzeit und Rotationshistorie mit der festen Uhr neu erzeugen.
          await win.webContents.executeJavaScript("document.querySelector('[data-vendor-refresh]')?.click(); true").catch(() => {});
          await new Promise((resolve) => setTimeout(resolve, 600));
        }
        const png = await captureSnapshot(win, 'page-' + view);
        fs.writeFileSync(path.join(dir, view + '.png'), png);
        log('page ' + view);
      }
      // Dashboard und Einstellungen als zusätzliche Baselines.
      await win.webContents.executeJavaScript("document.querySelector('#inventoryCloseBtn')?.click(); document.querySelector('#dashboardBtn')?.click(); true").catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 900));
      let extra = await captureSnapshot(win, 'page-dashboard');
      fs.writeFileSync(path.join(dir, 'dashboard.png'), extra);
      log('page dashboard');
      await win.webContents.executeJavaScript("document.querySelector('#settingsBtn')?.click(); true").catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 700));
      extra = await captureSnapshot(win, 'page-settings');
      fs.writeFileSync(path.join(dir, 'settings.png'), extra);
      log('page settings');
      await win.webContents.executeJavaScript("document.querySelector('#settingsCloseBtn')?.click(); true").catch(() => {});
      await win.webContents.executeJavaScript("document.body.classList.add('mode-overlay'); document.querySelector('#overlayHudEditBtn')?.click(); true").catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 700));
      extra = await captureSnapshot(win, 'page-hud');
      fs.writeFileSync(path.join(dir, 'hud.png'), extra);
      log('page hud');
      await win.webContents.executeJavaScript("document.querySelector('#hudEditorClose')?.click(); document.body.classList.remove('mode-overlay'); true").catch(() => {});
      // Zusatzaufnahme im TV-Modus: Inventar (Kacheln, Tooltip-Ziele).
      if (process.env.INV_TV_MODE === '1') {
        await win.webContents.executeJavaScript("document.querySelector('.dinv-tab[data-tab=\"inventory\"]')?.click(); true").catch(() => {});
        await new Promise((resolve) => setTimeout(resolve, 900));
        const png = await captureSnapshot(win, 'page-inventory');
        fs.writeFileSync(path.join(dir, 'inventory.png'), png);
        log('page inventory');
        await win.webContents.executeJavaScript("document.querySelector('.dinv-tab[data-tab=\"loadouts\"]')?.click(); true").catch(() => {});
        await new Promise((resolve) => setTimeout(resolve, 900));
        const png2 = await captureSnapshot(win, 'page-loadouts');
        fs.writeFileSync(path.join(dir, 'loadouts.png'), png2);
        log('page loadouts');
      }
    } catch (error) {
      log('page-shot-fehler ' + (error && error.message));
    }
  }
  if (process.env.INV_DIALOG_SHOTS && result && result.ok) {
    try {
      const dir = process.env.INV_DIALOG_SHOTS;
      fs.mkdirSync(dir, { recursive: true });
      showForCapture(win);
      await win.webContents.executeJavaScript("document.querySelector('#inventoryBtn')?.click(); true").catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 700));
      const shot = async (name) => {
        const png = await captureSnapshot(win, 'dialog-' + name);
        fs.writeFileSync(path.join(dir, name + '.png'), png);
        log('dialog ' + name);
      };
      // Item-Popup
      await win.webContents.executeJavaScript("document.querySelector('.dinv-tile')?.click(); true").catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 800));
      await shot('popup');
      await win.webContents.executeJavaScript("document.querySelector('.inv-popup-close')?.click(); true").catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 300));
      // Loadout-Editor
      await win.webContents.executeJavaScript("document.querySelector('.dinv-tab[data-tab=\"loadouts\"]')?.click(); true").catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 900));
      await shot('loadouts');
    } catch (error) {
      log('dialog-shot-fehler ' + (error && error.message));
    }
  }
  if (process.env.INV_TV_AUDIT && result && result.ok) {
    try {
      showForCapture(win);
      await win.webContents.executeJavaScript("document.querySelector('#inventoryBtn')?.click(); document.querySelectorAll('.inv-popup-close').forEach((b) => b.click()); document.body.classList.add('tv-mode'); document.body.style.zoom = '1.25'; document.body.style.setProperty('--ui-zoom', '1.25'); true").catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 900));
      const audit = [];
      for (const view of ['overview', 'builds', 'week', 'collection', 'vendor']) {
        await win.webContents.executeJavaScript("(async () => { document.querySelector('.dinv-tab[data-tab=\"tools\"]')?.click(); for (let i = 0; i < 60 && !document.querySelector('[data-tool-view]'); i += 1) await new Promise((r) => setTimeout(r, 50)); document.querySelector('[data-tool-view=\"" + view + "\"]')?.click(); return true; })()").catch(() => {});
        await new Promise((resolve) => setTimeout(resolve, 700));
        const found = await win.webContents.executeJavaScript(`(() => {
          const bad = [];
          const contrastIssues = [];
          let minContrast = 21;
          const parse = (value) => {
            const match = String(value || '').match(/rgba?\\(([^)]+)\\)/);
            if (!match) return null;
            const parts = match[1].split(',').map(Number);
            return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
          };
          const over = (top, bottom) => {
            if (!bottom) return top;
            const a = top.a;
            return {
              r: top.r * a + bottom.r * (1 - a),
              g: top.g * a + bottom.g * (1 - a),
              b: top.b * a + bottom.b * (1 - a),
              a: 1
            };
          };
          const luminance = (color) => {
            const channel = (value) => {
              const c = value / 255;
              return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
            };
            return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
          };
          const backgroundOf = (el) => {
            let node = el;
            let result = null;
            while (node && node !== document.documentElement.parentNode) {
              const style = getComputedStyle(node);
              const color = parse(style.backgroundColor);
              if (color && color.a > 0.02) {
                result = over(color, result);
                if (color.a >= 0.98) break;
              }
              node = node.parentElement;
            }
            return result || { r: 11, g: 16, b: 24, a: 1 };
          };
          for (const el of document.querySelectorAll('body *')) {
            const text = String(el.textContent || '').trim();
            if (!text) continue;
            const rect = el.getBoundingClientRect();
            if (rect.width < 2 || rect.height < 2) continue;
            const style = getComputedStyle(el);
            if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) continue;
            if ([...el.childNodes].some((node) => node.nodeType === 1)) continue;
            // Deaktivierte Steuerelemente sind von Kontrastregeln ausgenommen.
            const isDisabled = el.disabled === true
              || el.getAttribute('aria-disabled') === 'true'
              || Number(style.opacity) < 0.55
              || Number(getComputedStyle(el).opacity) < 0.55;
            const size = parseFloat(style.fontSize) || 0;
            const color = isDisabled ? null : parse(style.color);
            if (color) {
              const fg = over(color, backgroundOf(el));
              const bg = backgroundOf(el);
              const l1 = luminance(fg);
              const l2 = luminance(bg);
              const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
              minContrast = Math.min(minContrast, ratio);
              if (ratio < 4.5) contrastIssues.push({ cls: String(el.className || el.tagName), parent: String((el.parentElement && el.parentElement.className) || ''), color: String(style.color), ratio: Math.round(ratio * 10) / 10, text: text.slice(0, 40) });
            }
            if (size >= 10) continue;
            bad.push({ cls: String(el.className || el.tagName), size: Math.round(size * 10) / 10, text: text.slice(0, 46) });
          }
          const focusable = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, summary, [tabindex]')]
            .filter((el) => {
              const rect = el.getBoundingClientRect();
              if (rect.width < 2 || rect.height < 2) return false;
              const style = getComputedStyle(el);
              return style.display !== 'none' && style.visibility !== 'hidden';
            });
          const unreachable = focusable.filter((el) => Number(el.tabIndex) < 0).length;
          return {
            size: bad,
            minContrast: Math.round(minContrast * 10) / 10,
            contrastIssues: contrastIssues.slice(0, 5),
            focusables: focusable.length,
            unreachable
          };
        })()`).catch(() => ({ size: [], minContrast: 21, contrastIssues: [], focusables: 0, unreachable: 0 }));
        audit.push({ view, bad: (found && found.size) || [], minContrast: (found && found.minContrast) || 21, contrastIssues: (found && found.contrastIssues) || [], focusables: (found && found.focusables) || 0, unreachable: (found && found.unreachable) || 0 });
      }
      fs.writeFileSync(process.env.INV_TV_AUDIT, JSON.stringify({ zoom: 1.25, views: audit }, null, 2));
      log('tv-audit ' + process.env.INV_TV_AUDIT);
    } catch (error) {
      log('tv-audit-fehler ' + (error && error.message));
    }
  }
  if (process.env.INV_TV_PROBE && result && result.ok) {
    try {
      showForCapture(win);
      const probe = await win.webContents.executeJavaScript(`(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        document.querySelector('#inventoryBtn')?.click();
        document.querySelectorAll('.inv-popup-close').forEach((b) => b.click());
        document.body.classList.add('tv-mode');
        document.body.style.zoom = '1.25'; document.body.style.setProperty('--ui-zoom', '1.25');
        document.querySelector('.dinv-tab[data-tab="tools"]')?.click();
        for (let i = 0; i < 60 && !document.querySelector('[data-tool-view]'); i += 1) await wait(50);
        document.querySelector('[data-tool-view="builds"]')?.click();
        await wait(800);
        const pieces = [...document.querySelectorAll('[data-picker-tip]')];
        const first = pieces[0] || null;
        const tabbable = Boolean(first && first.tabIndex >= 0);
        if (first) first.focus();
        await wait(200);
        const tipShown = Boolean(document.querySelector('.picker-tooltip.show'));
        if (first) first.blur();
        await wait(120);
        const tipHidden = !document.querySelector('.picker-tooltip.show');
        // Kleinste sichtbare Schrift im aktuellen Bild.
        let minFont = 99;
        for (const el of document.querySelectorAll('body *')) {
          const text = String(el.textContent || '').trim();
          if (!text) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width < 2 || rect.height < 2) continue;
          const style = getComputedStyle(el);
          if (style.visibility === 'hidden' || style.display === 'none') continue;
          if ([...el.childNodes].some((node) => node.nodeType === 1)) continue;
          minFont = Math.min(minFont, parseFloat(style.fontSize) || 99);
        }
        return { pieces: pieces.length, tabbable, tipShown, tipHidden, minFont: Math.round(minFont * 10) / 10 };
      })()`).catch((error) => ({ error: String(error && error.message) }));
      fs.writeFileSync(process.env.INV_TV_PROBE, JSON.stringify(probe, null, 2));
      log('tv-probe ' + process.env.INV_TV_PROBE);
    } catch (error) {
      log('tv-probe-fehler ' + (error && error.message));
    }
  }
  // Bei Fehlschlag ein Bildschirmfoto für die Fehlersuche ablegen.
  if (!(result && result.ok) && process.env.INV_FAIL_SHOT) {
    try {
      showForCapture(win);
      await new Promise((resolve) => setTimeout(resolve, 400));
      const png = await captureSnapshot(win, 'fail-shot');
      fs.writeFileSync(process.env.INV_FAIL_SHOT, png);
      log('fail-shot ' + process.env.INV_FAIL_SHOT);
    } catch (error) {
      log('fail-shot-fehler ' + (error && error.message));
    }
  }
  finish(result && result.ok ? 0 : 1, result || { ok: false, error: 'kein __INVTEST__' });
  });
});

app.on('window-all-closed', () => {});
