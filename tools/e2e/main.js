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

// Isolierter Test-userData-Ordner für deterministische EN-Aufnahmen.
// Wird vom Aufrufer (tools/en-visual-test.js) als temporärer Ordner
// angelegt und nach dem Lauf wieder entfernt.
if (process.env.INV_USER_DATA) {
  try {
    fs.mkdirSync(process.env.INV_USER_DATA, { recursive: true });
    app.setPath('userData', process.env.INV_USER_DATA);
    log('userData ' + process.env.INV_USER_DATA);
  } catch (error) {
    log('user-data-fehler ' + (error && error.message));
  }
}

function readHarnessUiLanguage() {
  try {
    const configPath = path.join(app.getPath('userData'), 'config.json');
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    return config && config.appearance && config.appearance.uiLanguage === 'en' ? 'en' : 'de';
  } catch (error) {
    return 'de';
  }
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
const VISUAL_CAPTURE = Boolean(process.env.INV_SCREENSHOT || process.env.INV_PAGE_SHOTS || process.env.INV_DIALOG_SHOTS || process.env.INV_EN_SHOTS);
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

// --- Statische EN-Harness-Seiten (HUD/Einstellungen) ------------------
// Nutzt das echte Markup und die echten Stylesheets aus renderer/,
// aber ohne app.js (kein Electron-API-Bedarf) und mit fester Sprache.
// Skripte werden als eigene Route ausgeliefert, weil die CSP der echten
// index.html nur 'self' erlaubt.
function buildEnHarnessScript(kind) {
  const common = `
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const applyEnglish = async () => {
  for (let i = 0; i < 120 && !(window.i18n && window.__I18N_EN__); i += 1) await wait(50);
  if (window.i18n) {
    window.i18n.setLanguage('en');
    await wait(400);
    if (typeof window.i18n.apply === 'function') window.i18n.apply();
    await wait(150);
  }
};`;
  if (kind === 'hud') {
    return `import { createOverlayHud } from '/renderer/js/overlay-hud.js';
import { openControllerHelp, closeControllerHelp } from '/renderer/js/controller-help.js';
${common}
(async () => {
  document.body.classList.add('mode-overlay', 'anim-none');
  const setText = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
  for (const id of ['overlayWeekly', 'overlayActivity', 'overlayChampion', 'overlayVault']) document.getElementById(id)?.removeAttribute('hidden');
  setText('overlayReset', '05:00');
  setText('overlayWeeklyReset', '3T 12:00');
  setText('overlaySessionTime', '0:42');
  setText('overlayStopwatchTime', '0:00');
  setText('overlayActivityText', 'Nightfall');
  setText('overlayChampionValue', '3/3');
  setText('overlayVaultValue', '374/500');
  setText('miniReset', '05:00');
  setText('miniChecklist', '0/22');
  setText('miniXur', '–');
  const cfg = {
    gamepad: {
      bindings: { click: 0, back: 1, reload: 2, precision: 6, categoryPrev: 4, categoryNext: 5, settings: 8, hide: 9, notes: -1, hud: -1 },
      combo: [10, 11]
    },
    overlay: {
      chipOrder: ['clock', 'weekly', 'stopwatch', 'session', 'activity', 'champion', 'vault', 'minidash'],
      showItems: {},
      hudScale: 'm',
      chipStyles: {},
      chipRules: {},
      chipZones: {},
      chipGaps: {},
      hudAutoProfile: false,
      profiles: []
    }
  };
  const hud = createOverlayHud({
    getConfig: () => cfg,
    setConfig: (patch) => { if (patch && patch.overlay) Object.assign(cfg.overlay, patch.overlay); },
    liveActivityName: () => 'Nightfall'
  });
  hud.toggle(true);
  await applyEnglish();
  await wait(200);
  window.__enOpenHelp = () => openControllerHelp(() => cfg);
  window.__enCloseHelp = () => closeControllerHelp();
  window.__EN_READY__ = true;
})();`;
  }
  return `(async () => {
${common}
  document.body.classList.add('anim-none');
  const modal = document.querySelector('#settingsModal');
  if (!modal) throw new Error('settingsModal fehlt');
  modal.classList.remove('hidden', 'settings-simple');
  document.body.classList.add('modal-open');
  for (const tab of modal.querySelectorAll('[data-settings-tab]')) {
    tab.classList.toggle('active', tab.dataset.settingsTab === 'security');
  }
  for (const panel of modal.querySelectorAll('[data-settings-panel]')) {
    panel.classList.toggle('active', panel.dataset.settingsPanel === 'security');
  }
  const btn = modal.querySelector('#portableImportBtn');
  const activeDetails = btn && btn.closest('details');
  for (const details of modal.querySelectorAll('details.settings-group')) details.open = details === activeDetails;
  if (activeDetails) activeDetails.open = true;
  await applyEnglish();
  if (btn) btn.scrollIntoView({ block: 'center' });
  await wait(250);
  window.__EN_READY__ = true;
})();`;
}

function buildEnHarnessPage(kind) {
  let html = fs.readFileSync(path.join(ROOT, 'renderer', 'index.html'), 'utf8');
  html = html.replace('<script type="module" src="js/app.js"></script>', '');
  html = html.replace('<head>', '<head>\n  <base href="/renderer/">');
  html = html.replace('</body>', `<script type="module" src="/renderer/__en-${kind}.js"></script>\n</body>`);
  return html;
}

const EN_AUDIT_SELECTORS = {
  inventory: ['#inventoryView .inventory-view-head button', '.inventory-toolbar button', '.dinv-tab', '.inventory-toolbar select', '.inventory-toolbar input', '.inventory-toolbar'],
  cleanup: ['#inventoryCleanupModal .modal-card', '#inventoryCleanupModal button', '#inventoryCleanupModal label', '#inventoryCleanupModal .check-row', '#inventoryCleanupModal select', '#inventoryCleanupModal input[type="number"]'],
  history: ['#inventoryHistoryModal .modal-card', '#inventoryHistoryModal button', '#inventoryHistoryModal .inv-history-row', '#inventoryHistoryModal .inv-history-entry'],
  hud: ['#overlayBar button', '#overlayBar .overlay-clock', '#overlayBar .overlay-weekly', '#overlayBar .overlay-stopwatch', '#overlayBar .overlay-session', '#overlayBar .overlay-activity', '#overlayBar .overlay-champion', '#overlayBar .overlay-vault', '#overlayBar .overlay-minidash', '#overlayBar .overlay-focus', '#hudEditorPanel button', '#hudEditorPanel select', '#hudEditorPanel .hud-chip-row', '#hudEditorPanel .hud-chip-name'],
  help: ['#controllerHelpModal .modal-card', '#controllerHelpModal button', '#controllerHelpModal .controller-help-row', '#controllerHelpModal .controller-help-key', '#controllerHelpModal .controller-help-action'],
  settings: ['#settingsModal .modal-card', '#settingsModal .settings-tab', '#settingsModal button', '#settingsModal .settings-search-row input', '#settingsModal .settings-panel.active .field-hint']
};

async function auditEnView(win, view) {
  const selectors = JSON.stringify(EN_AUDIT_SELECTORS[view] || []);
  const expression = `(() => {
    const view = ${JSON.stringify(view)};
    const selectors = ${selectors};
    const issues = [];
    const tol = 2;
    const vw = window.innerWidth;
    const isVisible = (el) => {
      if (!el) return false;
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return false;
      const style = getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0.01;
    };
    const describe = (el) => {
      const id = el.id ? '#' + el.id : '';
      const cls = typeof el.className === 'string' && el.className.trim()
        ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.')
        : '';
      return el.tagName.toLowerCase() + id + cls + ' "' + String(el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 44) + '"';
    };
    const seen = new Set();
    let checked = 0;
    for (const selector of selectors) {
      for (const el of document.querySelectorAll(selector)) {
        if (seen.has(el) || !isVisible(el)) continue;
        seen.add(el);
        checked += 1;
        const rect = el.getBoundingClientRect();
        if (rect.left < -1 || rect.right > vw + 1) {
          issues.push(view + ': außerhalb Viewport (' + Math.round(rect.left) + '..' + Math.round(rect.right) + ' von ' + vw + 'px): ' + describe(el));
        }
        if (el.matches('button, .dinv-tab, .settings-tab, .check-row, .overlay-clock, .overlay-weekly, .overlay-stopwatch, .overlay-session, .overlay-activity, .overlay-champion, .overlay-vault, .overlay-minidash, .overlay-focus, .hud-chip-name, .inv-history-row, .inv-history-entry, .controller-help-key, .controller-help-action')) {
          if (el.scrollWidth > el.clientWidth + tol) {
            issues.push(view + ': Text abgeschnitten (scrollWidth ' + el.scrollWidth + ' > clientWidth ' + el.clientWidth + '): ' + describe(el));
          }
        }
        const container = el.closest('.modal-card, #overlayBar, #hudEditorPanel, .inventory-view-head, .inventory-toolbar, .settings-nav');
        if (container && container !== el && isVisible(container)) {
          const box = container.getBoundingClientRect();
          if (rect.left < box.left - tol || rect.right > box.right + tol) {
            issues.push(view + ': außerhalb Container: ' + describe(el));
          }
        }
      }
    }
    if (document.documentElement.scrollWidth > vw + tol || document.body.scrollWidth > vw + tol) {
      issues.push(view + ': horizontaler Seitenüberlauf (' + Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) + 'px > ' + vw + 'px)');
    }
    return { view: view, checked: checked, issues: Array.from(new Set(issues)).slice(0, 30) };
  })()`;
  return win.webContents.executeJavaScript(expression).catch((error) => ({
    view,
    checked: 0,
    issues: [`${view}: Audit-Fehler: ${String((error && error.message) || error)}`]
  }));
}

function resolveFile(urlPath) {
  if (urlPath === '/' || urlPath === '/index.html') return path.join(TEMP, 'index.html');
  if (urlPath.startsWith('/__test/')) return path.join(TEMP, urlPath.slice('/__test/'.length));
  return path.join(ROOT, urlPath);
}

const server = http.createServer((req, res) => {
  const clean = decodeURIComponent(String(req.url || '/').split('?')[0]);
  if (clean === '/__en-hud' || clean === '/__en-settings') {
    try {
      const html = buildEnHarnessPage(clean === '/__en-hud' ? 'hud' : 'settings');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    } catch (error) {
      log('en-page-fehler ' + (error && error.message));
      res.writeHead(500); res.end('error');
    }
    return;
  }
  if (clean === '/renderer/__en-hud.js' || clean === '/renderer/__en-settings.js') {
    try {
      const script = buildEnHarnessScript(clean.endsWith('hud.js') ? 'hud' : 'settings');
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
      res.end(script);
    } catch (error) {
      log('en-script-fehler ' + (error && error.message));
      res.writeHead(500); res.end('error');
    }
    return;
  }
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

setTimeout(() => finish(1, { ok: false, error: 'Watchdog: kein Ergebnis nach 170s' }), process.env.INV_EN_SHOTS ? 170000 : 130000);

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
  if (process.env.INV_EN_SHOTS && result && result.ok) {
    try {
      const dir = process.env.INV_EN_SHOTS;
      fs.mkdirSync(dir, { recursive: true });
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const configuredLanguage = readHarnessUiLanguage();
      log('en-language ' + configuredLanguage);
      if (configuredLanguage !== 'en') throw new Error('config.json appearance.uiLanguage muss "en" sein (gefunden: ' + configuredLanguage + ').');
      showForCapture(win);
      const audit = [];
      const checks = [];
      const checkEn = (name, ok, detail) => {
        checks.push({ name, ok: Boolean(ok), detail: String(detail == null ? '' : detail).slice(0, 160) });
        log('en-check ' + name + ' ' + (ok ? 'OK' : 'FEHLER') + ' ' + String(detail == null ? '' : detail));
      };
      const shot = async (name) => {
        const png = await captureSnapshot(win, 'en-' + name);
        fs.writeFileSync(path.join(dir, name + '.png'), png);
        log('en-shot ' + name);
      };
      const auditView = async (view) => {
        const info = await auditEnView(win, view);
        audit.push(info);
        log('en-audit ' + JSON.stringify(info));
      };
      await win.webContents.executeJavaScript("window.i18n && window.i18n.setLanguage('en'); true").catch(() => {});
      await wait(700);
      await win.webContents.executeJavaScript("window.i18n && window.i18n.apply && window.i18n.apply(); true").catch(() => {});
      // Für die EN-Aufnahmen die echten App-Stylesheets nachladen (die
      // reduzierte E2E-Testseite lädt sonst nur tools.css).
      await win.webContents.executeJavaScript(`(() => {
        for (const href of ['/renderer/styles.css', '/renderer/dashboard.css', '/renderer/theme.css', '/renderer/brand.css']) {
          if (document.querySelector('link[data-en-css="' + href + '"]')) continue;
          const link = document.createElement('link');
          link.rel = 'stylesheet';
          link.href = href;
          link.dataset.enCss = href;
          document.head.appendChild(link);
        }
        return true;
      })()`).catch(() => {});
      await wait(600);
      checkEn('language applied', await win.webContents.executeJavaScript("document.documentElement.lang === 'en'").catch(() => false), await win.webContents.executeJavaScript("document.documentElement.lang").catch(() => ''));

      // Inventar: Toolbar/Kopf mit "Clean up" und "History".
      // Harness-Fixture: Kopfzeile darf in der Testseite umbrechen (im
      // echten UI stehen die Zusatz-Controls in einer eigenen Toolbar).
      await win.webContents.executeJavaScript(`(() => {
        if (!document.getElementById('enHarnessWrapStyle')) {
          const style = document.createElement('style');
          style.id = 'enHarnessWrapStyle';
          style.textContent = '#inventoryView .inventory-view-head { flex-wrap: wrap; } #inventoryView .inventory-head-controls { flex: 1 1 auto; min-width: 0; max-width: 100%; flex-wrap: wrap; justify-content: flex-end; } #inventoryView .inventory-toolbar { flex-wrap: wrap; }';
          document.head.appendChild(style);
        }
        document.querySelectorAll('.inv-popup-close').forEach((button) => button.click());
        document.querySelectorAll('.cmd-palette:not(.hidden) [aria-label="Schließen"]').forEach((button) => button.click());
        document.querySelector('#inventoryBtn')?.click();
        document.querySelector('.dinv-tab[data-tab="inventory"]')?.click();
        return true;
      })()`).catch(() => {});
      await wait(800);
      await win.webContents.executeJavaScript("window.i18n && window.i18n.apply && window.i18n.apply(); true").catch(() => {});
      await wait(200);
      const invText = await win.webContents.executeJavaScript(`(() => ({
        cleanup: String(document.querySelector('#inventoryCleanupBtn')?.textContent || '').trim(),
        history: String(document.querySelector('#inventoryHistoryBtn')?.textContent || '').trim()
      }))()`).catch(() => ({}));
      checkEn('inventory cleanup button EN', /clean up/i.test(invText.cleanup), invText.cleanup);
      checkEn('inventory history button EN', /history/i.test(invText.history), invText.history);
      await shot('inventory');
      await auditView('inventory');

      // Aufräum-Modal mit den neuen Schutz-Checkboxen.
      await win.webContents.executeJavaScript("document.querySelector('#inventoryCleanupBtn')?.click(); true").catch(() => {});
      await wait(650);
      await win.webContents.executeJavaScript("window.i18n && window.i18n.apply && window.i18n.apply(); true").catch(() => {});
      await wait(250);
      const cleanupInfo = await win.webContents.executeJavaScript(`(() => ({
        title: String(document.querySelector('#invCleanupTitle')?.textContent || '').trim(),
        text: String(document.querySelector('#inventoryCleanupModal')?.textContent || '')
      }))()`).catch(() => ({}));
      checkEn('cleanup modal EN', /clean up/i.test(cleanupInfo.title), cleanupInfo.title);
      checkEn('cleanup favorites checkbox EN', /keep favorites/i.test(cleanupInfo.text), cleanupInfo.text.slice(0, 80));
      checkEn('cleanup loadout checkbox EN', /keep items used in loadouts/i.test(cleanupInfo.text), cleanupInfo.text.slice(0, 120));
      await shot('cleanup');
      await auditView('cleanup');
      await win.webContents.executeJavaScript("document.querySelector('#inventoryCleanupModal [data-cleanup-cancel]')?.click(); document.querySelector('#inventoryCleanupModal [data-cleanup-close]')?.click(); true").catch(() => {});
      await wait(350);

      // Verlauf mit Gruppen.
      await win.webContents.executeJavaScript(`(() => {
        const helper = window.__d2invTest && window.__d2invTest.history;
        if (helper) { helper.clear(); helper.simulate(2); }
        document.querySelector('#inventoryHistoryBtn')?.click();
        return true;
      })()`).catch(() => {});
      await wait(550);
      await win.webContents.executeJavaScript("window.i18n && window.i18n.apply && window.i18n.apply(); true").catch(() => {});
      await wait(200);
      const historyInfo = await win.webContents.executeJavaScript(`(() => ({
        title: String(document.querySelector('#invHistoryTitle')?.textContent || '').trim(),
        groups: document.querySelectorAll('#inventoryHistoryModal .inv-history-group').length
      }))()`).catch(() => ({}));
      checkEn('history modal EN', /history/i.test(historyInfo.title), historyInfo.title);
      checkEn('history groups visible', Number(historyInfo.groups) >= 2, String(historyInfo.groups));
      await shot('history');
      await auditView('history');
      await win.webContents.executeJavaScript("document.querySelector('#inventoryHistoryModal [data-history-close]')?.click(); true").catch(() => {});
      await wait(300);

      // Echte HUD-/Overlay-Leiste mit "?"-Hilfe und HUD-Editor.
      await win.loadURL(`http://127.0.0.1:${port}/__en-hud`);
      await win.webContents.executeJavaScript(FREEZE_CLOCK_SOURCE).catch(() => {});
      let ready = false;
      for (let i = 0; i < 100 && !ready; i += 1) {
        ready = await win.webContents.executeJavaScript('Boolean(window.__EN_READY__)').catch(() => false);
        if (!ready) await wait(100);
      }
      if (!ready) throw new Error('HUD-Seite nicht bereit.');
      if (fixedViewportDebugger && fixedViewportDebugger.isAttached()) await applyFixedViewport(fixedViewportDebugger).catch(() => {});
      await wait(350);
      const helpLabel = await win.webContents.executeJavaScript("String(document.querySelector('#overlayControllerHelpBtn')?.getAttribute('title') || '')").catch(() => '');
      checkEn('overlay help button EN', /controller help/i.test(helpLabel), helpLabel);
      await shot('hud');
      await auditView('hud');
      await win.webContents.executeJavaScript("window.__enOpenHelp && window.__enOpenHelp(); true").catch(() => {});
      await wait(550);
      await win.webContents.executeJavaScript("window.i18n && window.i18n.apply && window.i18n.apply(); true").catch(() => {});
      await wait(200);
      const helpTitle = await win.webContents.executeJavaScript("String(document.querySelector('#controllerHelpTitle')?.textContent || '').trim()").catch(() => '');
      checkEn('controller help modal EN', /controller help/i.test(helpTitle), helpTitle);
      await shot('help');
      await auditView('help');

      // Echte Einstellungen (EN) mit neuem Portable-Import-Button.
      await win.loadURL(`http://127.0.0.1:${port}/__en-settings`);
      await win.webContents.executeJavaScript(FREEZE_CLOCK_SOURCE).catch(() => {});
      ready = false;
      for (let i = 0; i < 100 && !ready; i += 1) {
        ready = await win.webContents.executeJavaScript('Boolean(window.__EN_READY__)').catch(() => false);
        if (!ready) await wait(100);
      }
      if (!ready) throw new Error('Einstellungen-Seite nicht bereit.');
      if (fixedViewportDebugger && fixedViewportDebugger.isAttached()) await applyFixedViewport(fixedViewportDebugger).catch(() => {});
      await wait(350);
      const settingsInfo = await win.webContents.executeJavaScript(`(() => ({
        lang: document.documentElement.lang,
        portable: String(document.querySelector('#portableImportBtn')?.textContent || '').trim(),
        title: String(document.querySelector('#settingsTitle')?.textContent || '').trim()
      }))()`).catch(() => ({}));
      checkEn('settings title EN', /settings/i.test(settingsInfo.title), settingsInfo.title);
      checkEn('portable import button EN', /import data from portable folder/i.test(settingsInfo.portable), settingsInfo.portable);
      await shot('settings');
      await auditView('settings');

      // Englischen Modus am Ende wieder zurücksetzen.
      await win.webContents.executeJavaScript("window.i18n && window.i18n.setLanguage('de'); true").catch(() => {});
      await wait(200);
      const languageReset = await win.webContents.executeJavaScript("document.documentElement.lang || ''").catch(() => '');
      checkEn('language reset to de', languageReset === 'de', languageReset);
      fs.writeFileSync(process.env.INV_EN_AUDIT, JSON.stringify({ language: configuredLanguage, languageReset, checks, views: audit }, null, 2));
      log('en-shots ' + JSON.stringify({ dir, checks: checks.length, views: audit.map((entry) => ({ view: entry.view, issues: entry.issues.length })), languageReset }));
    } catch (error) {
      log('en-shot-fehler ' + (error && error.message));
      try {
        fs.writeFileSync(process.env.INV_EN_AUDIT, JSON.stringify({ error: String((error && error.message) || error), views: [] }, null, 2));
      } catch (writeError) { /* egal */ }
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
