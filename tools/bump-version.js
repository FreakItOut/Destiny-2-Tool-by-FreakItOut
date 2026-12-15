// ============================================================
// Versionsbump
// ============================================================
// Setzt die App-Version (package.json) und alle davon abgeleiteten
// Versionsstellen auf eine neue Version:
//
//   1. package.json                                    -> "version"
//   2. streamdeck/.../manifest.json                  -> "Version"
//   3. README.md / README.en.md                      -> die beiden
//      Download-Dateinamen Destiny.2.Tool.by.FreakItOut[.Setup].<version>.exe
//   4. RELEASE_NOTES.md, falls die erste Zeile
//      "# Destiny 2 Tool by FreakItOut <alte Version>" lautet:
//      Titelzeile, Download-Tabelle und der Prüfsummen-Dateiname
//      ("Destiny 2 Tool by FreakItOut <version>.exe").
//
// Der übrige Text der RELEASE_NOTES.md und die Changelog-Abschnitte
// werden NICHT geändert; am Ende wird eine Checkliste für die
// manuelle Nacharbeit ausgegeben.
//
// Aufruf:  node tools/bump-version.js <x.y.z> [--root <Projektordner>] [--dry-run]
// Rückgabe: Exit-Code 0 = alle Pflichtdateien gefunden und geschrieben
//           (bzw. im Dry-Run: gefunden und Änderungen geplant),
//           1 = Fehler (z. B. ungültige Version, Pflichtdatei fehlt).
//           Bei einem Fehler vor dem Schreiben wird nichts verändert.
//           Passt die Titelzeile der RELEASE_NOTES.md nicht zur alten
//           Version, wird diese Datei ausgelassen, die übrigen Dateien
//           werden geschrieben und der Exit-Code ist trotzdem 1.

const fs = require('node:fs');
const path = require('node:path');

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function usage() {
  return [
    'Aufruf: node tools/bump-version.js <x.y.z> [--root <Projektordner>] [--dry-run]',
    '  <x.y.z>          Neue Version, z. B. 1.19.0',
    '  --root <ordner>  Zielprojekt (Standard: Ordner über diesem Skript)',
    '  --dry-run        Nur geplante Änderungen zeigen, nichts schreiben',
  ].join('\n');
}

function parseArgs(argv) {
  const result = { version: null, root: null, dryRun: false, help: false, errors: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      result.dryRun = true;
    } else if (arg === '--root') {
      if (i + 1 >= argv.length) result.errors.push('--root braucht einen Projektordner als Argument.');
      else result.root = argv[++i];
    } else if (arg.startsWith('--root=')) {
      result.root = arg.slice('--root='.length);
      if (!result.root) result.errors.push('--root braucht einen Projektordner als Argument.');
    } else if (arg === '--help' || arg === '-h') {
      result.help = true;
    } else if (arg.startsWith('-')) {
      result.errors.push(`Unbekannte Option: ${arg}`);
    } else if (result.version === null) {
      result.version = arg;
    } else {
      result.errors.push(`Mehrere Versionsangaben: ${result.version} und ${arg}`);
    }
  }
  return result;
}

function readFile(root, relative) {
  const abs = path.join(root, relative);
  let raw;
  try {
    raw = fs.readFileSync(abs, 'utf8');
  } catch (error) {
    return { relative, abs, missing: true, text: '', bom: '' };
  }
  const bom = raw.startsWith('\uFEFF') ? '\uFEFF' : '';
  return { relative, abs, missing: false, bom, text: bom ? raw.slice(1) : raw };
}

function replaceAllLiteral(text, from, to) {
  const parts = text.split(from);
  return { text: parts.join(to), count: parts.length - 1 };
}

function replaceJsonField(text, field, value) {
  const pattern = new RegExp(`("${field}"\\s*:\\s*")[^"]*(")`);
  if (!pattern.test(text)) return null;
  return text.replace(pattern, `$1${value}$2`);
}

const args = parseArgs(process.argv.slice(2));
if (args.help && !args.errors.length) {
  console.log(usage());
  process.exit(0);
}
if (args.errors.length || !args.version || !SEMVER.test(args.version)) {
  for (const error of args.errors) console.error(`Fehler: ${error}`);
  if (args.version && !SEMVER.test(args.version)) {
    console.error(`Fehler: "${args.version}" ist keine gültige Version (MAJOR.MINOR.PATCH, z. B. 1.19.0).`);
  } else if (!args.version) {
    console.error('Fehler: Keine Version angegeben.');
  }
  console.error(usage());
  process.exit(1);
}

const newVersion = args.version;
const root = args.root ? path.resolve(args.root) : path.join(__dirname, '..');

const fatal = [];       // Fehler vor dem Schreiben: es wird nichts verändert.
const notesIssues = []; // RELEASE_NOTES.md-Probleme: Übrige Dateien werden geschrieben, Exit-Code 1.
const changes = [];     // { relative, file, detail, newText } – in dieser Reihenfolge schreiben.

// ---- 1. package.json: alte Version lesen, nur "version" ersetzen ----
const pkgFile = readFile(root, 'package.json');
let oldVersion = '';
if (pkgFile.missing) {
  fatal.push('package.json fehlt im Zielprojekt.');
} else {
  let pkg = null;
  try { pkg = JSON.parse(pkgFile.text); } catch (error) { fatal.push('package.json ist kein gültiges JSON.'); }
  if (pkg) {
    oldVersion = String(pkg.version || '');
    if (!SEMVER.test(oldVersion)) {
      fatal.push(`package.json enthält keine gültige Version (gefunden: "${oldVersion || '(fehlt)'}").`);
    } else if (oldVersion === newVersion) {
      fatal.push(`Die neue Version ${newVersion} entspricht bereits der aktuellen Version in package.json.`);
    } else {
      const replaced = replaceJsonField(pkgFile.text, 'version', newVersion);
      if (replaced === null) fatal.push('package.json: Feld "version" wurde nicht gefunden.');
      else changes.push({ relative: pkgFile.relative, file: pkgFile, detail: `version: ${oldVersion} → ${newVersion}`, newText: replaced });
    }
  }
}

if (!oldVersion || !SEMVER.test(oldVersion) || oldVersion === newVersion) {
  // Ohne lesbare alte Version lassen sich die übrigen Stellen nicht sicher bestimmen.
  for (const error of fatal) console.error(`Fehler: ${error}`);
  console.error('Es wurde keine Datei verändert.');
  process.exit(1);
}

// ---- 2. Stream-Deck-Plugin: nur "Version" ersetzen ----
const manifestRelative = 'streamdeck/com.freakitout.d2tool.sdPlugin/manifest.json';
const manifestFile = readFile(root, manifestRelative);
if (manifestFile.missing) {
  fatal.push(`${manifestRelative} fehlt.`);
} else {
  let manifest = null;
  try { manifest = JSON.parse(manifestFile.text); } catch (error) { fatal.push(`${manifestRelative} ist kein gültiges JSON.`); }
  if (manifest) {
    const manifestVersion = String(manifest.Version || '');
    if (!manifestVersion) {
      fatal.push(`${manifestRelative}: Feld "Version" fehlt.`);
    } else {
      const replaced = replaceJsonField(manifestFile.text, 'Version', newVersion);
      if (replaced === null) fatal.push(`${manifestRelative}: Feld "Version" wurde nicht gefunden.`);
      else {
        const note = manifestVersion !== oldVersion ? ` (vorher ${manifestVersion}, abweichend von package.json ${oldVersion})` : '';
        changes.push({ relative: manifestFile.relative, file: manifestFile, detail: `Version: ${manifestVersion} → ${newVersion}${note}`, newText: replaced });
      }
    }
  }
}

// ---- 3. README.md / README.en.md: nur die beiden Download-Dateinamen ----
const portableOld = `Destiny.2.Tool.by.FreakItOut.${oldVersion}.exe`;
const setupOld = `Destiny.2.Tool.by.FreakItOut.Setup.${oldVersion}.exe`;
const portableNew = `Destiny.2.Tool.by.FreakItOut.${newVersion}.exe`;
const setupNew = `Destiny.2.Tool.by.FreakItOut.Setup.${newVersion}.exe`;
for (const relative of ['README.md', 'README.en.md']) {
  const file = readFile(root, relative);
  if (file.missing) {
    fatal.push(`${relative} fehlt.`);
    continue;
  }
  const portable = replaceAllLiteral(file.text, portableOld, portableNew);
  const setup = replaceAllLiteral(portable.text, setupOld, setupNew);
  if (portable.count === 0) fatal.push(`${relative}: Download-Dateiname ${portableOld} nicht gefunden.`);
  if (setup.count === 0) fatal.push(`${relative}: Download-Dateiname ${setupOld} nicht gefunden.`);
  if (portable.count > 0 && setup.count > 0) {
    changes.push({ relative, file, detail: `${portable.count + setup.count} Download-Dateinamen auf ${newVersion} gesetzt`, newText: setup.text });
  }
}

// ---- 4. RELEASE_NOTES.md: nur bei passender Titelzeile anfassen ----
const notesFile = readFile(root, 'RELEASE_NOTES.md');
if (notesFile.missing) {
  fatal.push('RELEASE_NOTES.md fehlt.');
} else {
  const expectedTitle = `# Destiny 2 Tool by FreakItOut ${oldVersion}`;
  const firstLine = notesFile.text.split(/\r?\n/, 1)[0].trim();
  if (firstLine !== expectedTitle) {
    notesIssues.push(`RELEASE_NOTES.md: Erste Zeile ist nicht "${expectedTitle}" (gefunden: "${firstLine}"). Die Datei wurde nicht angefasst und muss manuell auf ${newVersion} gebracht werden.`);
  } else {
    const newTitle = `# Destiny 2 Tool by FreakItOut ${newVersion}`;
    let text = notesFile.text.replace(expectedTitle, newTitle);
    const portable = replaceAllLiteral(text, portableOld, portableNew);
    text = portable.text;
    const setup = replaceAllLiteral(text, setupOld, setupNew);
    text = setup.text;
    const checksumOld = `Destiny 2 Tool by FreakItOut ${oldVersion}.exe`;
    const checksum = replaceAllLiteral(text, checksumOld, `Destiny 2 Tool by FreakItOut ${newVersion}.exe`);
    text = checksum.text;
    if (portable.count === 0) notesIssues.push(`RELEASE_NOTES.md: Download-Dateiname ${portableOld} nicht gefunden.`);
    if (setup.count === 0) notesIssues.push(`RELEASE_NOTES.md: Download-Dateiname ${setupOld} nicht gefunden.`);
    if (checksum.count === 0) notesIssues.push(`RELEASE_NOTES.md: Prüfsummen-Dateiname ${checksumOld} nicht gefunden.`);
    changes.push({
      relative: notesFile.relative,
      file: notesFile,
      detail: `Titelzeile, ${portable.count + setup.count} Download-Dateinamen und ${checksum.count} Prüfsummen-Dateinamen auf ${newVersion} gesetzt (übriger Text unverändert)`,
      newText: text,
    });
  }
}

if (fatal.length) {
  for (const error of fatal) console.error(`Fehler: ${error}`);
  console.error('Es wurde keine Datei verändert.');
  process.exit(1);
}

// ---- Schreiben (außer im Dry-Run) ----
if (!args.dryRun) {
  try {
    for (const change of changes) fs.writeFileSync(change.file.abs, change.file.bom + change.newText, 'utf8');
  } catch (error) {
    console.error(`Fehler beim Schreiben: ${error.message}`);
    process.exit(1);
  }
}

// ---- Zusammenfassung + manuelle Checkliste ----
console.log(args.dryRun
  ? `Dry-Run: Version ${oldVersion} → ${newVersion} im Zielprojekt ${root} (keine Datei wurde geschrieben):`
  : `Versionsbump: ${oldVersion} → ${newVersion} im Zielprojekt ${root}:`);
for (const change of changes) {
  console.log(` - ${args.dryRun ? 'würde ändern' : 'geändert'}: ${change.relative} (${change.detail})`);
}
for (const issue of notesIssues) console.error(`WARNUNG: ${issue}`);

console.log('');
console.log(`MANUELL ZU ERLEDIGEN (wird vom Bump-Werkzeug NICHT geändert, für ${newVersion}):`);
console.log(`  [ ] CHANGELOG.md: Abschnitt "## [${newVersion}] – <Datum>" mit den Änderungen ergänzen.`);
console.log(`  [ ] CHANGELOG.en.md: Abschnitt "## [${newVersion}] – <Datum>" (englisch) ergänzen.`);
console.log('  [ ] RELEASE_NOTES.md: Release-Text (Deutsch und English, z. B. "Neu/Behoben in ...") manuell auf die neue Version bringen. Das Werkzeug hat nur Titelzeile, Download-Tabelle und Prüfsummen-Dateinamen angepasst, den übrigen Text nicht.');
console.log('  [ ] Danach "node tools/release-check.js" ausführen (prüft u. a. die neuen Changelog-Abschnitte).');

process.exit(notesIssues.length ? 1 : 0);
