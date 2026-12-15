// ============================================================
// Veröffentlichungs-Prüfung
// ============================================================
// Stellt sicher, dass ausschließlich die Standard-Edition gebaut
// und veröffentlicht wird. Die Lenastheo Limited Edition ist privat
// und darf in keinem Release-Artefakt oder Paket landen.
//
// Aufruf:  node tools/release-check.js
// Rückgabe: Exit-Code 0 = Standard-Edition, 1 = gesperrt.

const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const problems = [];

function read(relative) {
  try { return fs.readFileSync(path.join(root, relative), 'utf8').replace(/^\uFEFF/, ''); } catch (error) { return ''; }
}

const pkgText = read('package.json');
let pkg = {};
try { pkg = JSON.parse(pkgText || '{}'); } catch (error) { problems.push('package.json ist kein gültiges JSON.'); }

const name = String(pkg.name || '');
const productName = String((pkg.build && pkg.build.productName) || '');
const appNameLine = (read('electron/main.js').match(/const APP_NAME = ["'](.+?)["']/) || [])[1] || '';

if (/lenastheo/i.test(name) || /lenastheo/i.test(productName) || /lenastheo/i.test(appNameLine)) {
  problems.push('Dies ist die Lenastheo Limited Edition. Sie ist von Veröffentlichungen ausgeschlossen.');
}
if (pkg.private === true) {
  problems.push('package.json ist als "private" markiert und kann nicht veröffentlicht werden.');
}

// Das Stream-Deck-Plugin wird mit dem Release ausgeliefert und muss
// dieselbe Version wie die App tragen.
const version = String(pkg.version || '');
let manifest = null;
try {
  manifest = JSON.parse(read('streamdeck/com.freakitout.d2tool.sdPlugin/manifest.json') || '{}');
} catch (error) {
  manifest = null;
}
if (!manifest) {
  problems.push('Stream-Deck-Plugin: manifest.json fehlt oder ist kein gültiges JSON.');
} else if (!version) {
  problems.push('Stream-Deck-Plugin: package.json enthält keine Version.');
} else if (manifest.Version !== version) {
  problems.push(`Stream-Deck-Plugin: Version ${manifest.Version || '(fehlt)'} passt nicht zu package.json ${version}.`);
}

// Der Release-Workflow veröffentlicht RELEASE_NOTES.md als Release-Text;
// Titel und Download-Dateinamen müssen zur Version passen.
const notes = read('RELEASE_NOTES.md');
if (!notes) {
  problems.push('RELEASE_NOTES.md fehlt.');
} else if (!version) {
  problems.push('RELEASE_NOTES.md: package.json enthält keine Version.');
} else {
  const expectedTitle = `# Destiny 2 Tool by FreakItOut ${version}`;
  const firstLine = notes.split(/\r?\n/, 1)[0].trim();
  if (firstLine !== expectedTitle) {
    problems.push(`RELEASE_NOTES.md: Erste Zeile muss "${expectedTitle}" sein, ist aber "${firstLine}".`);
  }
  for (const file of [`Destiny.2.Tool.by.FreakItOut.${version}.exe`, `Destiny.2.Tool.by.FreakItOut.Setup.${version}.exe`]) {
    const row = new RegExp(`\\|\\s*\`${file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\`\\s*\\|`);
    if (!row.test(notes)) problems.push(`RELEASE_NOTES.md: Downloads-Tabelle enthält ${file} nicht.`);
  }
}

// Für die aktuelle Version muss es in beiden Changelogs einen eigenen
// Abschnitt geben (Format: "## [1.18.5] – 2026-12-14", Trenner "-" oder "–").
for (const changelog of ['CHANGELOG.md', 'CHANGELOG.en.md']) {
  const text = read(changelog);
  if (!version) {
    problems.push(`${changelog}: package.json enthält keine Version.`);
  } else if (!text) {
    problems.push(`${changelog}: Abschnitt für Version ${version} fehlt (Datei fehlt).`);
  } else {
    const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const heading = new RegExp(`^## \\[${escaped}\\](?:[ \\t]*[-–][^\\r\\n]*)?[ \\t]*$`, 'm');
    if (!heading.test(text)) {
      problems.push(`${changelog}: Abschnitt für Version ${version} fehlt.`);
    }
  }
}

// Kopien oder Artefakte der Limited Edition im Projektordner erkennen.
const skip = new Set(['node_modules', 'dist', '.git']);
function scan(directory, depth) {
  if (depth > 3) return;
  let entries = [];
  try { entries = fs.readdirSync(directory, { withFileTypes: true }); } catch (error) { return; }
  for (const entry of entries) {
    if (skip.has(entry.name)) continue;
    if (/lenastheo/i.test(entry.name)) {
      problems.push(`Lenastheo-Artefakt im Projekt: ${path.relative(root, path.join(directory, entry.name))}`);
      continue;
    }
    if (entry.isDirectory()) scan(path.join(directory, entry.name), depth + 1);
  }
}
scan(root, 0);

// Auch die fertigen Build-Artefakte dürfen keine LE-Dateien enthalten.
try {
  for (const name of fs.readdirSync(path.join(root, 'dist'))) {
    if (/lenastheo/i.test(name)) problems.push(`Lenastheo-Artefakt im Build: dist/${name}`);
  }
} catch (error) { /* noch kein Build vorhanden */ }

if (problems.length) {
  console.error('VERÖFFENTLICHUNG GESPERRT:');
  for (const problem of problems) console.error(` - ${problem}`);
  console.error('Es wird ausschließlich die Standard-Edition veröffentlicht.');
  process.exit(1);
}

console.log(`Veröffentlichung erlaubt: ${productName || name} (Standard-Edition).`);
console.log('Die Lenastheo Limited Edition ist ausgeschlossen.');
