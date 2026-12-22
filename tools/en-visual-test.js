'use strict';

// ============================================================
// Englischer Layout-Audit + Snapshots
// ============================================================
// Startet den E2E-Harness mit isoliertem Test-userData und
// appearance.uiLanguage = 'en', nimmt kritische Ansichten mit fester
// Inhaltsgröße 1384×835 auf und prüft zusätzlich per DOM-Messung auf
// horizontale Überläufe/abgeschnittene Texte in Buttons, HUD-Chips
// und Modalen. Danach wird die Sprache zurückgesetzt und der
// temporäre userData-Ordner entfernt.
//
// Aufruf: npm run test:en-visual
// Baselines: tools/e2e/visual/en/<STD|LE>/<ansicht>.png
// Aktualisieren: D2_UPDATE_BASELINES=1 npm run test:en-visual

const { app, nativeImage } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { logRetry, logRetrySummary } = require('./visual-retry');

const ROOT = path.resolve(__dirname, '..');
const HARNESS = path.join(__dirname, 'e2e');
const TEST_NAME = 'EN-Visual';
const TOLERANCE = 0.04;
const UPDATE = process.env.D2_UPDATE_BASELINES === '1';
const EXPECTED_WIDTH = 1384;
const EXPECTED_HEIGHT = 835;
const VIEWS = ['hud', 'help', 'inventory', 'cleanup', 'history', 'settings'];
const ELECTRON = process.execPath;

const targets = [];
const isLe = /lenastheo/i.test(path.basename(ROOT));
const stdRoot = isLe ? path.resolve(ROOT, '..', 'Destiny 2 Tool') : ROOT;
const leRoot = isLe ? ROOT : (process.env.D2_LE_ROOT || path.resolve(ROOT, '..', 'Destiny 2 Tool Lenastheo Edition'));
if (fs.existsSync(path.join(stdRoot, 'renderer', 'index.html'))) targets.push({ label: 'STD', root: stdRoot });
if (process.env.D2_E2E_SKIP_LE !== '1' && fs.existsSync(path.join(leRoot, 'renderer', 'index.html'))) targets.push({ label: 'LE', root: leRoot });

function cleanupBase(base) {
  if (!base) return;
  try { fs.rmSync(base, { recursive: true, force: true }); } catch (error) { /* egal */ }
}

function runOne({ label, root }) {
  return new Promise((resolve) => {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), `d2-en-visual-${label}-`));
    const outDir = path.join(base, 'shots');
    const userData = path.join(base, 'userdata');
    const auditPath = path.join(base, 'audit.json');
    fs.mkdirSync(outDir, { recursive: true });
    fs.mkdirSync(userData, { recursive: true });
    fs.writeFileSync(path.join(userData, 'config.json'), JSON.stringify({ appearance: { uiLanguage: 'en' } }, null, 2), 'utf8');
    const child = spawn(ELECTRON, [HARNESS], {
      cwd: HARNESS,
      windowsHide: true,
      env: {
        ...process.env,
        INV_ROOT: root,
        INV_EN_SHOTS: outDir,
        INV_USER_DATA: userData,
        INV_EN_AUDIT: auditPath
      }
    });
    let output = '';
    let settled = false;
    const done = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ label, root, base, outDir, auditPath, output, ...result });
    };
    child.stdout.on('data', (chunk) => { output += chunk; });
    child.stderr.on('data', (chunk) => { output += chunk; });
    child.on('error', (error) => done({ ok: false, error: error.message || String(error) }));
    const timer = setTimeout(() => {
      try { child.kill(); } catch (error) { /* egal */ }
      done({ ok: false, error: 'Zeitüberschreitung' });
    }, 180000);
    child.on('exit', () => {
      setTimeout(() => {
        const missing = VIEWS.filter((view) => {
          try { return fs.statSync(path.join(outDir, `${view}.png`)).size <= 0; } catch (error) { return true; }
        });
        done(missing.length ? { ok: false, error: `Fehlende Aufnahmen: ${missing.join(', ')}` } : { ok: true });
      }, 500);
    });
  });
}

function compareImages(baselinePath, shotPath) {
  const shot = nativeImage.createFromPath(shotPath);
  if (shot.isEmpty()) return { ratio: 1, error: 'Bild nicht lesbar' };
  const shotSize = shot.getSize();
  if (shotSize.width !== EXPECTED_WIDTH || shotSize.height !== EXPECTED_HEIGHT) {
    return { ratio: 1, error: `Größe geändert (erwartet ${EXPECTED_WIDTH}x${EXPECTED_HEIGHT}, erhalten ${shotSize.width}x${shotSize.height})` };
  }
  if (UPDATE) {
    fs.mkdirSync(path.dirname(baselinePath), { recursive: true });
    fs.copyFileSync(shotPath, baselinePath);
    return { ratio: 0, baseline: true, updated: true };
  }
  if (!fs.existsSync(baselinePath)) {
    fs.mkdirSync(path.dirname(baselinePath), { recursive: true });
    fs.copyFileSync(shotPath, baselinePath);
    return { ratio: 0, baseline: true };
  }
  const baseline = nativeImage.createFromPath(baselinePath);
  if (baseline.isEmpty()) return { ratio: 1, error: 'Bild nicht lesbar' };
  const baseSize = baseline.getSize();
  if (baseSize.width !== shotSize.width || baseSize.height !== shotSize.height) {
    return { ratio: 1, error: `Größe geändert (erwartet ${EXPECTED_WIDTH}x${EXPECTED_HEIGHT}, Baseline ${baseSize.width}x${baseSize.height}, erhalten ${shotSize.width}x${shotSize.height})` };
  }
  const a = baseline.getBitmap();
  const b = shot.getBitmap();
  if (a.length !== b.length) return { ratio: 1, error: `Größe geändert (erwartet ${EXPECTED_WIDTH}x${EXPECTED_HEIGHT}, erhalten ${shotSize.width}x${shotSize.height})` };
  let changed = 0;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) changed += 1;
  return { ratio: changed / a.length };
}

function readAudit(auditPath) {
  try {
    return JSON.parse(fs.readFileSync(auditPath, 'utf8'));
  } catch (error) {
    return null;
  }
}

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  let failed = false;
  let retries = 0;
  for (const target of targets) {
    let result = await runOne(target);
    if (!result.ok) {
      cleanupBase(result.base);
      const cause = result.error || 'Harness fehlgeschlagen';
      await new Promise((resolve) => setTimeout(resolve, 1500));
      result = await runOne(target);
      retries += 1;
      logRetry(TEST_NAME, target.label, cause, result.ok);
    }
    if (!result.ok) {
      console.error(`${target.label}: ${result.error || 'fehlgeschlagen'}`);
      if (result.output) console.error(result.output.split(/\r?\n/).slice(-8).join('\n'));
      failed = true;
      cleanupBase(result.base);
      continue;
    }
    const baseDir = path.join(target.root, 'tools', 'e2e', 'visual', 'en', target.label);
    fs.mkdirSync(baseDir, { recursive: true });
    const rows = [];
    for (const view of VIEWS) {
      const shot = path.join(result.outDir, `${view}.png`);
      const baseline = path.join(baseDir, `${view}.png`);
      const diff = compareImages(baseline, shot);
      rows.push(`${view} ${diff.updated ? 'aktualisiert' : diff.baseline ? 'Baseline neu' : `${(diff.ratio * 100).toFixed(2)} %`}${diff.error ? ` (${diff.error})` : ''}`);
      if (!diff.baseline && (diff.error || diff.ratio > TOLERANCE)) failed = true;
    }
    const audit = readAudit(result.auditPath);
    let layoutIssues = 0;
    if (!audit || audit.error) {
      console.error(`${target.label}: Layout-Audit fehlgeschlagen: ${audit && audit.error ? audit.error : 'audit.json fehlt'}`);
      failed = true;
      layoutIssues += 1;
    } else {
      if (audit.language !== 'en') {
        console.error(`${target.label}: Layout-Audit lief nicht mit Englisch (language=${audit.language}).`);
        failed = true;
        layoutIssues += 1;
      }
      if (audit.languageReset !== 'de') {
        console.error(`${target.label}: Englischer Modus wurde nicht auf Deutsch zurückgesetzt (languageReset=${audit.languageReset}).`);
        failed = true;
        layoutIssues += 1;
      }
      for (const entry of audit.checks || []) {
        if (entry.ok) continue;
        console.error(`${target.label}: EN-Prüfung fehlgeschlagen: ${entry.name} – ${entry.detail}`);
        failed = true;
        layoutIssues += 1;
      }
      const auditedViews = new Set();
      for (const entry of audit.views || []) {
        auditedViews.add(entry.view);
        for (const issue of entry.issues || []) {
          console.error(`${target.label}: LAYOUT: ${issue}`);
          failed = true;
          layoutIssues += 1;
        }
      }
      for (const view of VIEWS) {
        if (!auditedViews.has(view)) {
          console.error(`${target.label}: Layout-Audit für Ansicht "${view}" fehlt.`);
          failed = true;
          layoutIssues += 1;
        }
      }
    }
    const checked = audit && Array.isArray(audit.views) ? audit.views.reduce((sum, entry) => sum + (Number(entry.checked) || 0), 0) : 0;
    console.log(`=== ${target.label}: ${rows.join(' · ')} · Layout ${layoutIssues ? `${layoutIssues} Problem(e)` : `OK (${checked} Elemente)`}`);
    cleanupBase(result.base);
  }
  logRetrySummary(retries);
  console.log(failed ? 'EN-VISUAL/Layout FEHLGESCHLAGEN' : 'EN-VISUAL/Layout OK');
  app.exit(failed ? 1 : 0);
});

app.on('window-all-closed', () => {});
