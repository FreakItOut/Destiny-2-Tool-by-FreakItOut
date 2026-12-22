'use strict';

// ============================================================
// Release-Prepare prüfen
//  - Temp-Kopie des Projekts + temporäres Git-Repo
//  - Fehlerfälle (Version zu klein/ungültig, Tag existiert,
//    Pflichtdatei fehlt, RELEASE_NOTES.md nicht parsebar)
//  - --dry-run schreibt nichts
//  - voller Lauf erzeugt Version/Manifest/README/Changelog/
//    Release-Notes-Entwurf; release-check in der Kopie ist grün
//  - --no-bump lässt Version/Manifest unverändert
// Aufruf: node tools/release-prepare-test.js
// ============================================================

const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CURRENT_PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const OLD_VERSION = String(CURRENT_PKG.version || '1.19.0');
const [MAJOR_VERSION, MINOR_VERSION] = OLD_VERSION.split('.').map(Number);
const NEXT_VERSION = `${MAJOR_VERSION}.${MINOR_VERSION + 1}.0`;
const TOO_SMALL_VERSION = '0.0.1';
const INVALID_VERSION = NEXT_VERSION.replace(/\.\d+$/, '');
const REQUIRED_COPY = [
  'package.json',
  'README.md',
  'README.en.md',
  'CHANGELOG.md',
  'CHANGELOG.en.md',
  'RELEASE_NOTES.md',
  'streamdeck/com.freakitout.d2tool.sdPlugin/manifest.json'
];
const TOOL_COPY = [
  'tools/release-prepare.js',
  'tools/bump-version.js',
  'tools/release-check.js'
];

let checks = 0;
let failures = 0;
function check(label, condition, detail) {
  checks += 1;
  if (condition) return;
  failures += 1;
  console.error(`FAIL ${label}${detail === undefined ? '' : ` — ${detail}`}`);
}

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', windowsHide: true, timeout: 60000 });
  return {
    status: result.status,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
    output: `${result.stdout || ''}${result.stderr || ''}`,
    error: result.error
  };
}

function git(root, args) {
  const result = run('git', ['-C', root, ...args], root);
  if (result.status !== 0) throw new Error(`git ${args.join(' ')}: ${result.output.trim()}`);
  return result;
}

function copyFile(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

function fixtureContent(relative, version) {
  if (relative === 'README.en.md') {
    return `# Tool\n\n- \`Destiny.2.Tool.by.FreakItOut.${version}.exe\` – portable\n- \`Destiny.2.Tool.by.FreakItOut.Setup.${version}.exe\` – setup\n`;
  }
  if (relative === 'CHANGELOG.md') {
    return `# Changelog\n\n## [${version}] – 2026-12-15\n\n### Neu\n\n- Alt.\n`;
  }
  if (relative === 'CHANGELOG.en.md') {
    return `# Changelog\n\n## [${version}] – 2026-12-15\n\n### New\n\n- Old.\n`;
  }
  if (relative === 'RELEASE_NOTES.md') {
    return `# Destiny 2 Tool by FreakItOut ${version}

[Deutsch](#deutsch) · [English](#english)

---

## Deutsch

- **Poststelle direkt im Popup verschieben** – Alt.

### Downloads

| Datei | Inhalt |
| --- | --- |
| \`Destiny.2.Tool.by.FreakItOut.${version}.exe\` | Portable |
| \`Destiny.2.Tool.by.FreakItOut.Setup.${version}.exe\` | Installer |

\`Destiny 2 Tool by FreakItOut ${version}.exe\`

### Voraussetzungen

- Windows

### Hinweise

- Hinweis

### Datenschutz

- Datenschutz

---

## English

### Downloads

| File | Content |
| --- | --- |
| \`Destiny.2.Tool.by.FreakItOut.${version}.exe\` | Portable |
| \`Destiny.2.Tool.by.FreakItOut.Setup.${version}.exe\` | Setup |

\`Destiny 2 Tool by FreakItOut ${version}.exe\`

### Requirements

- Windows

### Notes

- Note

### Privacy

- Privacy
`;
  }
  return '';
}

function makeCopy(label) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `d2-release-prepare-${label}-`));
  for (const relative of REQUIRED_COPY) {
    const source = path.join(ROOT, relative);
    const target = path.join(dir, relative);
    if (fs.existsSync(source)) {
      copyFile(source, target);
    } else {
      const content = fixtureContent(relative, OLD_VERSION);
      if (!content) throw new Error(`Pflichtdatei fehlt: ${relative}`);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content, 'utf8');
    }
  }
  for (const relative of TOOL_COPY) copyFile(path.join(ROOT, relative), path.join(dir, relative));
  return dir;
}

function initRepo(dir) {
  git(dir, ['init', '-q']);
  git(dir, ['config', 'user.email', 'test@example.invalid']);
  git(dir, ['config', 'user.name', 'Release Test']);
  git(dir, ['config', 'commit.gpgsign', 'false']);
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-q', '-m', 'chore: initial release state']);
  git(dir, ['tag', `v${OLD_VERSION}`]);
}

function commit(dir, message, file, content) {
  fs.writeFileSync(path.join(dir, file), content, 'utf8');
  git(dir, ['add', file]);
  git(dir, ['commit', '-q', '-m', message]);
}

function snapshot(dir) {
  const out = {};
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      if (entry.name === '.git' || entry.name === 'node_modules') continue;
      const abs = path.join(current, entry.name);
      if (entry.isDirectory()) walk(abs);
      else if (entry.isFile()) {
        const relative = path.relative(dir, abs).replace(/\\/g, '/');
        out[relative] = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex');
      }
    }
  };
  walk(dir);
  return JSON.stringify(out);
}

function prepare(dir, args) {
  return run(process.execPath, [path.join(dir, 'tools', 'release-prepare.js'), ...args, '--root', dir], dir);
}

const today = (() => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
})();

const dirs = [];
let mainDir = '';
try {
  // ---- Hauptkopie mit Git-Historie ----
  mainDir = makeCopy('main');
  dirs.push(mainDir);
  initRepo(mainDir);
  commit(mainDir, 'feat(inventory): add quick action', 'dev-history.txt', '1\n');
  commit(mainDir, 'fix(overlay): keep focus stable', 'dev-history.txt', '2\n');
  commit(mainDir, 'perf(renderer): reduce repaint time', 'dev-history.txt', '3\n');
  commit(mainDir, 'docs: update release guide', 'dev-history.txt', '4\n');
  commit(mainDir, `chore(release): prepare ${NEXT_VERSION}`, 'dev-history.txt', '5\n');

  // Merge-Commit (muss ignoriert werden); der Branch-Commit bleibt erhalten.
  const branch = git(mainDir, ['rev-parse', '--abbrev-ref', 'HEAD']).stdout.trim();
  git(mainDir, ['checkout', '-q', '-b', 'side']);
  commit(mainDir, 'test: add regression case', 'side-history.txt', 'side\n');
  git(mainDir, ['checkout', '-q', branch]);
  git(mainDir, ['merge', '--no-ff', '-q', '-m', "Merge branch 'side'", 'side']);

  // ---- Fehlerfälle: nichts wird geschrieben ----
  const cleanHash = snapshot(mainDir);

  const tooSmall = prepare(mainDir, [TOO_SMALL_VERSION]);
  check('Version zu klein → Exitcode != 0', tooSmall.status !== 0, tooSmall.output);
  check('Version zu klein → keine Datei verändert', snapshot(mainDir) === cleanHash);

  const equalVersion = prepare(mainDir, [OLD_VERSION]);
  check('Gleiche Version → Exitcode != 0', equalVersion.status !== 0, equalVersion.output);
  check('Gleiche Version → keine Datei verändert', snapshot(mainDir) === cleanHash);

  const invalidVersion = prepare(mainDir, [INVALID_VERSION]);
  check('Ungültige Version → Exitcode != 0', invalidVersion.status !== 0, invalidVersion.output);
  check('Ungültige Version → keine Datei verändert', snapshot(mainDir) === cleanHash);

  git(mainDir, ['tag', `v${NEXT_VERSION}`]);
  const existingTag = prepare(mainDir, [NEXT_VERSION]);
  check(`Bestehender Tag v${NEXT_VERSION} → Exitcode != 0`, existingTag.status !== 0, existingTag.output);
  check('Bestehender Tag → keine Datei verändert', snapshot(mainDir) === cleanHash);
  git(mainDir, ['tag', '-d', `v${NEXT_VERSION}`]);

  const readmePath = path.join(mainDir, 'README.md');
  const readmeBackup = fs.readFileSync(readmePath);
  fs.unlinkSync(readmePath);
  const missingHash = snapshot(mainDir);
  const missingFile = prepare(mainDir, [NEXT_VERSION]);
  check('Fehlende Pflichtdatei → Exitcode != 0', missingFile.status !== 0, missingFile.output);
  check('Fehlende Pflichtdatei → keine Datei verändert', snapshot(mainDir) === missingHash);
  fs.writeFileSync(readmePath, readmeBackup);

  const notesPath = path.join(mainDir, 'RELEASE_NOTES.md');
  const notesBackup = fs.readFileSync(notesPath);
  fs.unlinkSync(notesPath);
  const missingNotesHash = snapshot(mainDir);
  const missingNotes = prepare(mainDir, [NEXT_VERSION]);
  check('Fehlende RELEASE_NOTES.md → Exitcode != 0', missingNotes.status !== 0, missingNotes.output);
  check('Fehlende RELEASE_NOTES.md → keine Datei verändert', snapshot(mainDir) === missingNotesHash);
  fs.writeFileSync(notesPath, notesBackup);

  fs.writeFileSync(notesPath, '# Falscher Titel\n\n## Deutsch\n\nKein Downloads-Abschnitt.\n', 'utf8');
  const brokenHash = snapshot(mainDir);
  const brokenNotes = prepare(mainDir, [NEXT_VERSION]);
  check('Unparsebare RELEASE_NOTES.md → Exitcode != 0', brokenNotes.status !== 0, brokenNotes.output);
  check('Unparsebare RELEASE_NOTES.md → Warnung ausgegeben', /WARNUNG/i.test(brokenNotes.output), brokenNotes.output);
  check('Unparsebare RELEASE_NOTES.md → Datei unangetastet, nichts geschrieben', snapshot(mainDir) === brokenHash);

  fs.writeFileSync(notesPath, `# Destiny 2 Tool by FreakItOut ${OLD_VERSION}\n\n## Deutsch\n\nKein Boilerplate.\n\n## English\n\nNo boilerplate.\n`, 'utf8');
  const noBoilerplateHash = snapshot(mainDir);
  const noBoilerplate = prepare(mainDir, [NEXT_VERSION]);
  check('RELEASE_NOTES.md ohne Boilerplate → Exitcode != 0', noBoilerplate.status !== 0, noBoilerplate.output);
  check('RELEASE_NOTES.md ohne Boilerplate → Warnung ausgegeben', /WARNUNG/i.test(noBoilerplate.output), noBoilerplate.output);
  check('RELEASE_NOTES.md ohne Boilerplate → Datei unangetastet, nichts geschrieben', snapshot(mainDir) === noBoilerplateHash);
  fs.writeFileSync(notesPath, notesBackup);

  // ---- Dry-Run ----
  const beforeDry = snapshot(mainDir);
  const dry = prepare(mainDir, [NEXT_VERSION, '--dry-run']);
  check('Dry-Run → Exitcode 0', dry.status === 0, dry.output);
  check('Dry-Run → keine Datei geschrieben', snapshot(mainDir) === beforeDry);
  check('Dry-Run → zeigt geplante Änderungen', /Dry-Run/.test(dry.output) && /ENTWURF/.test(dry.output), dry.output.slice(-400));

  // ---- Voller Lauf ----
  const full = prepare(mainDir, [NEXT_VERSION]);
  check('Voller Lauf → Exitcode 0', full.status === 0, full.output);
  if (full.status !== 0) throw new Error('Voller Lauf fehlgeschlagen: ' + full.output);

  const pkg = JSON.parse(fs.readFileSync(path.join(mainDir, 'package.json'), 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(path.join(mainDir, 'streamdeck/com.freakitout.d2tool.sdPlugin/manifest.json'), 'utf8'));
  check(`package.json Version = ${NEXT_VERSION}`, pkg.version === NEXT_VERSION, pkg.version);
  check(`Manifest Version = ${NEXT_VERSION}`, manifest.Version === NEXT_VERSION, manifest.Version);

  const readme = fs.readFileSync(path.join(mainDir, 'README.md'), 'utf8');
  const readmeEn = fs.readFileSync(path.join(mainDir, 'README.en.md'), 'utf8');
  for (const [label, text] of [['README.md', readme], ['README.en.md', readmeEn]]) {
    check(`${label}: neue Portable-Datei`, text.includes(`Destiny.2.Tool.by.FreakItOut.${NEXT_VERSION}.exe`));
    check(`${label}: neue Setup-Datei`, text.includes(`Destiny.2.Tool.by.FreakItOut.Setup.${NEXT_VERSION}.exe`));
  }

  const changelog = fs.readFileSync(path.join(mainDir, 'CHANGELOG.md'), 'utf8');
  const changelogEn = fs.readFileSync(path.join(mainDir, 'CHANGELOG.en.md'), 'utf8');
  check('CHANGELOG.md: Versionsabschnitt vorhanden', changelog.includes(`## [${NEXT_VERSION}] – ${today}`), changelog.slice(0, 600));
  check('CHANGELOG.md: vor dem obersten alten Abschnitt eingefügt', changelog.indexOf(`## [${NEXT_VERSION}]`) < changelog.indexOf(`## [${OLD_VERSION}]`));
  for (const heading of ['### Neu', '### Behoben', '### Technik']) check(`CHANGELOG.md: ${heading}`, changelog.includes(heading));
  for (const text of ['ENTWURF', 'add quick action', 'keep focus stable', 'reduce repaint time', 'update release guide', 'add regression case']) {
    check(`CHANGELOG.md: Bullet/Marker "${text}"`, changelog.includes(text));
  }
  check('CHANGELOG.md: Release-Commit ignoriert', !changelog.includes(`prepare ${NEXT_VERSION}`));
  check('CHANGELOG.en.md: Versionsabschnitt vorhanden', changelogEn.includes(`## [${NEXT_VERSION}] – ${today}`));
  for (const heading of ['### New', '### Fixed', '### Technical']) check(`CHANGELOG.en.md: ${heading}`, changelogEn.includes(heading));
  check('CHANGELOG.en.md: Entwurfsmarkierung', changelogEn.includes('DRAFT'));

  const notes = fs.readFileSync(path.join(mainDir, 'RELEASE_NOTES.md'), 'utf8');
  check('RELEASE_NOTES.md: Titelzeile', notes.split(/\r?\n/, 1)[0].trim() === `# Destiny 2 Tool by FreakItOut ${NEXT_VERSION}`, notes.split(/\r?\n/, 1)[0]);
  check('RELEASE_NOTES.md: Entwurfsmarkierung', /ENTWURF/.test(notes) && /DRAFT/.test(notes));
  for (const heading of [`### Neu in ${NEXT_VERSION}`, `### Behoben in ${NEXT_VERSION}`, `### Technik in ${NEXT_VERSION}`, `### New in ${NEXT_VERSION}`, `### Fixed in ${NEXT_VERSION}`, `### Technical in ${NEXT_VERSION}`]) {
    check(`RELEASE_NOTES.md: ${heading}`, notes.includes(heading));
  }
  for (const heading of ['### Voraussetzungen', '### Hinweise', '### Datenschutz', '### Requirements', '### Notes', '### Privacy']) {
    check(`RELEASE_NOTES.md: wiederkehrend ${heading}`, notes.includes(heading));
  }
  check('RELEASE_NOTES.md: zwei Downloads-Abschnitte', (notes.match(/^### Downloads\s*$/gm) || []).length === 2);
  check('RELEASE_NOTES.md: neue Downloadnamen', notes.includes(`Destiny.2.Tool.by.FreakItOut.${NEXT_VERSION}.exe`) && notes.includes(`Destiny.2.Tool.by.FreakItOut.Setup.${NEXT_VERSION}.exe`));
  check('RELEASE_NOTES.md: neuer Bullet', notes.includes('add quick action') && notes.includes('keep focus stable'));
  check('RELEASE_NOTES.md: Bullets beider Sprachen aus Changelog-Abschnitten', notes.includes('- **inventory:** add quick action') && notes.includes('- **renderer:** reduce repaint time'));
  check('RELEASE_NOTES.md: alter Textkörper nicht übernommen', !notes.includes('Poststelle direkt im Popup verschieben'));
  check('RELEASE_NOTES.md: genau zwei Trennlinien', (notes.match(/^---\s*$/gm) || []).length === 2);
  check('RELEASE_NOTES.md: kein doppelter Downloads-Block', !/### Downloads[\s\S]*### Downloads[\s\S]*### Downloads/.test(notes));

  const releaseCheck = run(process.execPath, [path.join(mainDir, 'tools', 'release-check.js')], mainDir);
  if (/lenastheo/i.test(path.basename(ROOT))) {
    check('release-check in Kopie → LE bleibt von Veröffentlichung ausgeschlossen', releaseCheck.status !== 0 && /ausgeschlossen/i.test(releaseCheck.output), releaseCheck.output);
    check('release-check in Kopie → LE-Prüfung meldet Ausschluss', /Lenastheo Limited Edition/.test(releaseCheck.output), releaseCheck.output);
  } else {
    check('release-check in Kopie → Exitcode 0', releaseCheck.status === 0, releaseCheck.output);
    check('release-check in Kopie → Veröffentlichung erlaubt', /Veröffentlichung erlaubt/.test(releaseCheck.output), releaseCheck.output);
  }

  // ---- Ableitung aus bestehenden Changelog-Abschnitten + Idempotenz ----
  const derivedDir = makeCopy('derived');
  dirs.push(derivedDir);
  const deChangelogPath = path.join(derivedDir, 'CHANGELOG.md');
  const enChangelogPath = path.join(derivedDir, 'CHANGELOG.en.md');
  const derivedDe = `# Changelog\n\n## [${NEXT_VERSION}] – 2026-12-20\n\n### Neu\n\n- **Neues Feature** – Aus dem deutschen Changelog.\n  - Unterpunkt DE\n\n### Technik\n\n- Technik-Bullet DE\n\n## [${OLD_VERSION}] – 2026-12-15\n\n### Neu\n\n- Alt.\n`;
  const derivedEn = `# Changelog\n\n## [${NEXT_VERSION}] – 2026-12-20\n\n### New\n\n- **New feature** – From the English changelog.\n  - Sub-bullet EN\n\n### Fixed\n\n- Fixed bullet EN\n\n## [${OLD_VERSION}] – 2026-12-15\n\n### New\n\n- Old.\n`;
  fs.writeFileSync(deChangelogPath, derivedDe, 'utf8');
  fs.writeFileSync(enChangelogPath, derivedEn, 'utf8');
  initRepo(derivedDir);
  commit(derivedDir, 'feat(ignored): existing changelog wins', 'dev-history.txt', 'y\n');
  const derived = prepare(derivedDir, [NEXT_VERSION, '--no-bump']);
  check('Ableitung aus Changelog → Exitcode 0', derived.status === 0, derived.output);
  const derivedNotes = fs.readFileSync(path.join(derivedDir, 'RELEASE_NOTES.md'), 'utf8');
  check('Ableitung: Titelzeile', derivedNotes.split(/\r?\n/, 1)[0].trim() === `# Destiny 2 Tool by FreakItOut ${NEXT_VERSION}`, derivedNotes.split(/\r?\n/, 1)[0]);
  check('Ableitung: DE-Bullet samt Unterpunkt', derivedNotes.includes('- **Neues Feature** – Aus dem deutschen Changelog.') && derivedNotes.includes('  - Unterpunkt DE'));
  check('Ableitung: EN-Bullet samt Unterpunkt', derivedNotes.includes('- **New feature** – From the English changelog.') && derivedNotes.includes('  - Sub-bullet EN'));
  for (const heading of [`### Neu in ${NEXT_VERSION}`, `### Technik in ${NEXT_VERSION}`, `### New in ${NEXT_VERSION}`, `### Fixed in ${NEXT_VERSION}`]) {
    check(`Ableitung: Überschrift "${heading}"`, derivedNotes.includes(heading));
  }
  check('Ableitung: leere DE-Gruppe "Behoben" ausgelassen', !derivedNotes.includes(`### Behoben in ${NEXT_VERSION}`));
  check('Ableitung: leere EN-Gruppe "Technical" ausgelassen', !derivedNotes.includes(`### Technical in ${NEXT_VERSION}`));
  check('Ableitung: keine Commit-Bullets statt Changelog', !derivedNotes.includes('existing changelog wins'));
  for (const heading of ['### Downloads', '### Voraussetzungen', '### Hinweise', '### Datenschutz', '### Requirements', '### Notes', '### Privacy']) {
    check(`Ableitung: Boilerplate ${heading} erhalten`, derivedNotes.includes(heading));
  }
  check('Ableitung: Downloads auf neuer Version', derivedNotes.includes(`Destiny.2.Tool.by.FreakItOut.${NEXT_VERSION}.exe`) && derivedNotes.includes(`Destiny.2.Tool.by.FreakItOut.Setup.${NEXT_VERSION}.exe`) && derivedNotes.includes(`Destiny 2 Tool by FreakItOut ${NEXT_VERSION}.exe`));
  check('Ableitung: alte Downloadnamen ersetzt', !derivedNotes.includes(`Destiny.2.Tool.by.FreakItOut.${OLD_VERSION}.exe`) && !derivedNotes.includes(`Destiny 2 Tool by FreakItOut ${OLD_VERSION}.exe`));
  check('Ableitung: keine Entwurfsmarkierung ohne Changelog-Entwurf', !/ENTWURF|DRAFT/.test(derivedNotes));
  check('Ableitung: zwei Trennlinien', (derivedNotes.match(/^---\s*$/gm) || []).length === 2);
  check('Ableitung: bestehende Changelog-Abschnitte unverändert', fs.readFileSync(deChangelogPath, 'utf8') === derivedDe && fs.readFileSync(enChangelogPath, 'utf8') === derivedEn);
  const derivedSnapshot = snapshot(derivedDir);
  const derivedAgain = prepare(derivedDir, [NEXT_VERSION, '--no-bump']);
  check('Erneuter Lauf → Exitcode 0', derivedAgain.status === 0, derivedAgain.output);
  check('Erneuter Lauf → nichts dupliziert/verändert', snapshot(derivedDir) === derivedSnapshot);
  const deAfter = fs.readFileSync(deChangelogPath, 'utf8');
  const enAfter = fs.readFileSync(enChangelogPath, 'utf8');
  check('Erneuter Lauf → Changelog-Abschnitt nur einmal', (deAfter.match(new RegExp(`^## \\[${NEXT_VERSION.replace(/\./g, '\\.')}\\]`, 'gm')) || []).length === 1 && (enAfter.match(new RegExp(`^## \\[${NEXT_VERSION.replace(/\./g, '\\.')}\\]`, 'gm')) || []).length === 1);

  // ---- --no-bump ----
  const noBumpDir = makeCopy('nobump');
  dirs.push(noBumpDir);
  initRepo(noBumpDir);
  commit(noBumpDir, 'feat(ui): add no bump case', 'dev-history.txt', 'x\n');
  const noBump = prepare(noBumpDir, [NEXT_VERSION, '--no-bump']);
  check('--no-bump → Exitcode 0', noBump.status === 0, noBump.output);
  const pkgNoBump = JSON.parse(fs.readFileSync(path.join(noBumpDir, 'package.json'), 'utf8'));
  const manifestNoBump = JSON.parse(fs.readFileSync(path.join(noBumpDir, 'streamdeck/com.freakitout.d2tool.sdPlugin/manifest.json'), 'utf8'));
  check(`--no-bump → package.json bleibt ${OLD_VERSION}`, pkgNoBump.version === OLD_VERSION, pkgNoBump.version);
  check(`--no-bump → Manifest bleibt ${OLD_VERSION}`, manifestNoBump.Version === OLD_VERSION, manifestNoBump.Version);
  const noBumpChangelog = fs.readFileSync(path.join(noBumpDir, 'CHANGELOG.md'), 'utf8');
  check('--no-bump → Changelog-Entwurf trotzdem erzeugt', noBumpChangelog.includes(`## [${NEXT_VERSION}]`));

  // ---- --no-bump mit gleicher Version + bestehendem Tag ----
  const sameVersionDir = makeCopy('same-version');
  dirs.push(sameVersionDir);
  initRepo(sameVersionDir); // legt Tag v${OLD_VERSION} an
  const sameBefore = snapshot(sameVersionDir);
  const smallerNoBump = prepare(sameVersionDir, [TOO_SMALL_VERSION, '--no-bump']);
  check('--no-bump kleinere Version → Exitcode != 0', smallerNoBump.status !== 0, smallerNoBump.output);
  check('--no-bump kleinere Version → keine Datei verändert', snapshot(sameVersionDir) === sameBefore);
  const sameWithoutFlag = prepare(sameVersionDir, [OLD_VERSION]);
  check('Gleiche Version ohne --no-bump → Exitcode != 0', sameWithoutFlag.status !== 0, sameWithoutFlag.output);
  check('Gleiche Version ohne --no-bump → keine Datei verändert', snapshot(sameVersionDir) === sameBefore);
  const sameNoBump = prepare(sameVersionDir, [OLD_VERSION, '--no-bump']);
  check('--no-bump gleiche Version → Exitcode 0', sameNoBump.status === 0, sameNoBump.output);
  check('--no-bump gleiche Version → bestehender Tag stört nicht',
    sameNoBump.status === 0 && !new RegExp(`Git-Tag v${OLD_VERSION.replace(/\./g, '\\.')} existiert bereits`).test(sameNoBump.output),
    sameNoBump.output);
  const pkgSame = JSON.parse(fs.readFileSync(path.join(sameVersionDir, 'package.json'), 'utf8'));
  check(`--no-bump gleiche Version → package.json bleibt ${OLD_VERSION}`, pkgSame.version === OLD_VERSION, pkgSame.version);
} catch (error) {
  failures += 1;
  console.error('FAIL Testausführung: ' + (error && error.message ? error.message : String(error)));
} finally {
  for (const dir of dirs) {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (error) { /* egal */ }
  }
}

if (failures) {
  console.error(`\n${failures} von ${checks} Prüfungen fehlgeschlagen.`);
  process.exit(1);
}
console.log(`Release-Prepare-Test OK: ${checks} Prüfungen.`);
