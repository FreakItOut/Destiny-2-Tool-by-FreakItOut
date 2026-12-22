'use strict';

// ============================================================
// Release vorbereiten
// ============================================================
// Bumpt die Version (falls nicht --no-bump), sammelt Conventional
// Commits seit dem letzten Tag und erzeugt Entwürfe für:
//   - CHANGELOG.md / CHANGELOG.en.md (neuer Versionsabschnitt)
//   - RELEASE_NOTES.md (Titel + DE/EN-Bullets aus den Changelog-
//     Abschnitten der Zielversion, wiederkehrende Abschnitte ab
//     "### Downloads" bleiben erhalten)
//
// Aufruf:
//   node tools/release-prepare.js <x.y.z> [--root <Projektordner>]
//        [--dry-run] [--no-bump]
//
// Keine Netzwerkzugriffe. Bei Fehlern vor dem Schreiben wird keine
// Datei verändert. --dry-run schreibt nichts.

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const CONVENTIONAL = /^([A-Za-z]+)(?:\(([^)]+)\))?(!)?:\s+(.+)$/;
const ALLOWED_TYPES = new Set(['feat', 'fix', 'perf', 'refactor', 'docs', 'test', 'chore', 'ci', 'build']);
const REQUIRED_FILES = [
  'package.json',
  'streamdeck/com.freakitout.d2tool.sdPlugin/manifest.json',
  'README.md',
  'README.en.md',
  'RELEASE_NOTES.md',
  'CHANGELOG.md',
  'CHANGELOG.en.md'
];

function usage() {
  return [
    'Aufruf: node tools/release-prepare.js <x.y.z> [--root <Projektordner>] [--dry-run] [--no-bump]',
    '  <x.y.z>          Neue Version, z. B. 1.20.0 (muss größer als package.json sein)',
    '  --root <ordner>  Zielprojekt (Standard: Ordner über diesem Skript)',
    '  --dry-run        Nur geplante Änderungen zeigen, nichts schreiben',
    '  --no-bump        Versionsbump (bump-version.js) überspringen'
  ].join('\n');
}

function parseArgs(argv) {
  const result = { version: null, root: null, dryRun: false, noBump: false, help: false, errors: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      result.dryRun = true;
    } else if (arg === '--no-bump') {
      result.noBump = true;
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

function compareSemver(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

function readText(root, relative) {
  const abs = path.join(root, relative);
  if (!fs.existsSync(abs)) return null;
  const raw = fs.readFileSync(abs, 'utf8');
  const bom = raw.startsWith('\uFEFF') ? '\uFEFF' : '';
  return { relative, abs, bom, text: bom ? raw.slice(1) : raw };
}

function replaceAllLiteral(text, from, to) {
  return text.split(from).join(to);
}

function todayIso() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function runGit(root, args) {
  const result = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', windowsHide: true });
  return {
    status: result.status,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
    error: result.error
  };
}

function collectCommits(root) {
  const inside = runGit(root, ['rev-parse', '--is-inside-work-tree']);
  if (inside.error || inside.status !== 0 || inside.stdout.trim() !== 'true') {
    return { ok: false, error: 'Zielprojekt ist kein Git-Repository (Commits/Tags nicht lesbar).' };
  }
  const described = runGit(root, ['describe', '--tags', '--abbrev=0']);
  const lastTag = described.status === 0 && described.stdout.trim() ? described.stdout.trim() : null;
  const range = lastTag ? `${lastTag}..HEAD` : 'HEAD';
  const log = runGit(root, ['log', `--format=%H%x1f%P%x1f%s%x1e`, range]);
  if (log.error || log.status !== 0) {
    return { ok: false, error: `Git-Log fehlgeschlagen: ${(log.stderr || log.stdout || (log.error && log.error.message) || '').trim()}` };
  }
  const groups = { feat: [], fix: [], other: [] };
  const ignored = [];
  const records = log.stdout.split('\x1e').map((entry) => entry.trim()).filter(Boolean);
  for (const record of records) {
    const [hash, parents, subjectRaw] = record.split('\x1f');
    const subject = String(subjectRaw || '').trim();
    const parentList = String(parents || '').trim().split(/\s+/).filter(Boolean);
    // Merge-Commits (mehrere Eltern oder klassische Merge-Nachricht) ignorieren.
    if (parentList.length > 1 || /^merge\b/i.test(subject)) {
      ignored.push({ hash, subject, reason: 'Merge' });
      continue;
    }
    // Release-/Bump-Commits ignorieren.
    if (/^chore\(release\)!?:/i.test(subject) || /^release(?:\([^)]*\))?!?:\s*/i.test(subject) || /^chore:\s*(?:release|bump)\b/i.test(subject)) {
      ignored.push({ hash, subject, reason: 'Release' });
      continue;
    }
    const match = CONVENTIONAL.exec(subject);
    if (!match) {
      ignored.push({ hash, subject, reason: 'kein Conventional Commit' });
      continue;
    }
    const type = match[1].toLowerCase();
    if (!ALLOWED_TYPES.has(type)) {
      ignored.push({ hash, subject, reason: `Typ ${type}` });
      continue;
    }
    const scope = match[2] ? match[2].trim() : '';
    const breaking = Boolean(match[3]);
    const description = match[4].trim();
    const bullet = `- ${scope ? `**${scope}:** ` : ''}${description}${breaking ? ' **(BREAKING)**' : ''}`;
    const group = type === 'feat' ? 'feat' : type === 'fix' ? 'fix' : 'other';
    groups[group].push({ type, scope, description, bullet });
  }
  return { ok: true, lastTag, range, groups, ignored };
}

function normalizeNewlines(text) {
  return String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

function parseReleaseNotes(rawText, oldVersion, newVersion) {
  const text = normalizeNewlines(rawText);
  const lines = text.split('\n');
  const expectedOldTitle = `# Destiny 2 Tool by FreakItOut ${oldVersion}`;
  const expectedNewTitle = `# Destiny 2 Tool by FreakItOut ${newVersion}`;
  const firstLine = (lines[0] || '').trim();
  if (firstLine !== expectedOldTitle && firstLine !== expectedNewTitle) {
    return { ok: false, reason: `Titelzeile passt nicht zu "${expectedOldTitle}" (gefunden: "${firstLine}").` };
  }
  const deIndex = lines.findIndex((line) => /^## Deutsch[ \t]*$/.test(line));
  if (deIndex < 0) return { ok: false, reason: 'Abschnitt "## Deutsch" fehlt.' };
  const enIndex = lines.findIndex((line, index) => index > deIndex && /^## English[ \t]*$/.test(line));
  if (enIndex < 0) return { ok: false, reason: 'Abschnitt "## English" fehlt.' };
  const deDownloads = lines.findIndex((line, index) => index > deIndex && index < enIndex && /^### Downloads[ \t]*$/.test(line));
  if (deDownloads < 0) return { ok: false, reason: 'Abschnitt "### Downloads" (Deutsch) fehlt.' };
  const enDownloads = lines.findIndex((line, index) => index > enIndex && /^### Downloads[ \t]*$/.test(line));
  if (enDownloads < 0) return { ok: false, reason: 'Abschnitt "### Downloads" (English) fehlt.' };

  // Deutscher Boilerplate endet vor dem Trenner "---" bzw. "## English".
  const deFooterLines = lines.slice(deDownloads, enIndex);
  while (deFooterLines.length && !deFooterLines[deFooterLines.length - 1].trim()) deFooterLines.pop();
  if (deFooterLines.length && /^---[ \t]*$/.test(deFooterLines[deFooterLines.length - 1])) {
    deFooterLines.pop();
    while (deFooterLines.length && !deFooterLines[deFooterLines.length - 1].trim()) deFooterLines.pop();
  }
  const rawDeFooter = deFooterLines.join('\n');
  const rawEnFooter = lines.slice(enDownloads).join('\n').replace(/\s+$/, '');
  if (!rawDeFooter || !rawEnFooter) return { ok: false, reason: 'Wiederkehrende Abschnitte ab "### Downloads" sind leer.' };

  // Alte oder bereits auf die Zielversion gebumpte Dateinamen akzeptieren
  // und den Boilerplate-Inhalt auf die Zielversion normalisieren.
  const deFooter = updateFooterVersions(rawDeFooter, oldVersion, newVersion);
  const enFooter = updateFooterVersions(rawEnFooter, oldVersion, newVersion);
  const portableNew = `Destiny.2.Tool.by.FreakItOut.${newVersion}.exe`;
  const setupNew = `Destiny.2.Tool.by.FreakItOut.Setup.${newVersion}.exe`;
  const checksumNew = `Destiny 2 Tool by FreakItOut ${newVersion}.exe`;
  for (const [label, footer] of [['Deutsch', deFooter], ['English', enFooter]]) {
    for (const name of [portableNew, setupNew, checksumNew]) {
      if (!footer.includes(name)) {
        return { ok: false, reason: `Abschnitt "${label}" ab "### Downloads" enthält "${name}" nicht.` };
      }
    }
  }
  return { ok: true, deFooter, enFooter };
}

function hasVersionSection(text, version) {
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^## \\[${escaped}\\](?:[ \\t]*[-–][^\\r\\n]*)?[ \\t]*$`, 'm').test(text);
}

const LABELS = {
  de: { feat: 'Neu', fix: 'Behoben', other: 'Technik', draftComment: 'ENTWURF: automatisch aus Conventional Commits seit dem letzten Tag erzeugt. Bitte Texte prüfen, ergänzen/übersetzen und diesen Hinweis vor dem Release entfernen.', draftNote: '**ENTWURF** – automatisch aus Commits generiert, bitte prüfen und überarbeiten.', empty: '- (keine Conventional Commits seit dem letzten Tag)' },
  en: { feat: 'New', fix: 'Fixed', other: 'Technical', draftComment: 'DRAFT: automatically generated from conventional commits since the last tag. Please review, edit/translate and remove this notice before release.', draftNote: '**DRAFT** – automatically generated from commits, please review and edit.', empty: '- (no conventional commits since the last tag)' }
};

function renderChangelogSection(version, date, lang, groups) {
  const labels = LABELS[lang];
  const lines = [
    `<!-- ${labels.draftComment} -->`,
    `## [${version}] – ${date}`,
    '',
    `> ${labels.draftNote}`,
    ''
  ];
  let count = 0;
  for (const key of ['feat', 'fix', 'other']) {
    if (!groups[key].length) continue;
    lines.push(`### ${labels[key]}`, '');
    for (const entry of groups[key]) lines.push(entry.bullet);
    lines.push('');
    count += groups[key].length;
  }
  if (count === 0) lines.push(labels.empty, '');
  return `${lines.join('\n')}\n`;
}

function insertChangelogSection(text, section) {
  const match = /^## \[/m.exec(text);
  if (match) return text.slice(0, match.index) + section + '\n' + text.slice(match.index);
  const prefix = text.endsWith('\n') ? text : `${text}\n`;
  return `${prefix}\n${section}`;
}

function updateFooterVersions(footer, oldVersion, newVersion) {
  const portableOld = `Destiny.2.Tool.by.FreakItOut.${oldVersion}.exe`;
  const setupOld = `Destiny.2.Tool.by.FreakItOut.Setup.${oldVersion}.exe`;
  const checksumOld = `Destiny 2 Tool by FreakItOut ${oldVersion}.exe`;
  let text = replaceAllLiteral(footer, portableOld, `Destiny.2.Tool.by.FreakItOut.${newVersion}.exe`);
  text = replaceAllLiteral(text, setupOld, `Destiny.2.Tool.by.FreakItOut.Setup.${newVersion}.exe`);
  text = replaceAllLiteral(text, checksumOld, `Destiny 2 Tool by FreakItOut ${newVersion}.exe`);
  return text;
}

function extractChangelogSection(text, version, lang) {
  const lines = normalizeNewlines(text).split('\n');
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const headingPattern = new RegExp(`^## \\[${escaped}\\](?:[ \\t]*[-–][^\\r\\n]*)?[ \\t]*$`);
  const start = lines.findIndex((line) => headingPattern.test(line));
  if (start < 0) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^##\s/.test(lines[i])) { end = i; break; }
  }
  const sectionLines = lines.slice(start + 1, end);
  const sectionText = sectionLines.join('\n');
  const draft = /<!--\s*(?:ENTWURF|DRAFT)\b/i.test(sectionText) || /^>\s*\*\*(?:ENTWURF|DRAFT)\b/im.test(sectionText);
  const groupMap = lang === 'de'
    ? { Neu: 'feat', Behoben: 'fix', Technik: 'other' }
    : { New: 'feat', Fixed: 'fix', Technical: 'other' };
  const rawGroups = {};
  let current = null;
  for (const line of sectionLines) {
    const heading = /^###\s+(.+?)\s*$/.exec(line);
    if (heading) {
      current = groupMap[heading[1]] || null;
      if (current && !rawGroups[current]) rawGroups[current] = [];
      continue;
    }
    if (current && rawGroups[current]) rawGroups[current].push(line);
  }
  const groups = { feat: '', fix: '', other: '' };
  for (const key of ['feat', 'fix', 'other']) {
    if (!rawGroups[key]) continue;
    const contentLines = rawGroups[key].slice();
    while (contentLines.length && !contentLines[0].trim()) contentLines.shift();
    while (contentLines.length && !contentLines[contentLines.length - 1].trim()) contentLines.pop();
    groups[key] = contentLines.join('\n');
  }
  return { draft, groups };
}

function renderChangelogBullets(lang, version, groups) {
  const labels = LABELS[lang];
  const lines = [];
  let count = 0;
  for (const key of ['feat', 'fix', 'other']) {
    const content = groups && groups[key];
    if (!content || !content.trim()) continue;
    lines.push(`### ${labels[key]} in ${version}`, '');
    lines.push(...content.split('\n'));
    lines.push('');
    count += 1;
  }
  if (count === 0) lines.push(labels.empty, '');
  return lines;
}

function renderReleaseNotes(version, deSection, enSection, parsed) {
  const draft = Boolean((deSection && deSection.draft) || (enSection && enSection.draft));
  const lines = [
    `# Destiny 2 Tool by FreakItOut ${version}`,
    ''
  ];
  if (draft) {
    lines.push(
      `<!-- ${LABELS.de.draftComment} -->`,
      '> **ENTWURF / DRAFT** – aus den Changelog-Abschnitten übernommen, bitte Texte prüfen, übersetzen und die Entwurfsmarkierungen entfernen.',
      ''
    );
  }
  lines.push(
    '[Deutsch](#deutsch) · [English](#english)',
    '',
    '---',
    '',
    '## Deutsch',
    '',
    ...renderChangelogBullets('de', version, deSection.groups),
    parsed.deFooter,
    '',
    '---',
    '',
    '## English',
    ''
  );
  if (draft) {
    lines.push(
      `<!-- ${LABELS.en.draftComment} -->`,
      '> **DRAFT** – copied from the changelog sections, please review/translate and remove draft markers.',
      ''
    );
  }
  lines.push(
    ...renderChangelogBullets('en', version, enSection.groups),
    parsed.enFooter,
    ''
  );
  return `${lines.join('\n')}\n`;
}

function printChecklist(version) {
  console.log('');
  console.log(`CHECKLISTE für ${version}:`);
  console.log('  [ ] CHANGELOG.md / CHANGELOG.en.md: Entwurf prüfen, ergänzen und Texte prüfen/übersetzen.');
  console.log('  [ ] RELEASE_NOTES.md: abgeleiteten Entwurf prüfen/übersetzen und Entwurfsmarkierungen entfernen.');
  console.log('  [ ] node tools/release-check.js (bzw. npm run release:check) ausführen.');
  console.log('  [ ] npm run sync:le ausführen (falls die Lenastheo-Edition mitgepflegt wird).');
  console.log('  [ ] npm run release:all für Build/Veröffentlichung ausführen.');
  console.log(`  [ ] Commit, Tag v${version} und Push (z. B. git commit, git tag v${version}, git push --follow-tags).`);
}

function runBump(root, version, dryRun) {
  const bumpScript = path.join(__dirname, 'bump-version.js');
  if (!fs.existsSync(bumpScript)) {
    return { ok: false, output: `bump-version.js fehlt: ${bumpScript}` };
  }
  const args = [bumpScript, version, '--root', root];
  if (dryRun) args.push('--dry-run');
  const result = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', windowsHide: true });
  return {
    ok: result.status === 0,
    status: result.status,
    output: `${result.stdout || ''}${result.stderr || ''}`.trim(),
    error: result.error
  };
}

function abort(message) {
  console.error(`Fehler: ${message}`);
  process.exit(1);
}

const args = parseArgs(process.argv.slice(2));
if (args.help && !args.errors.length) {
  console.log(usage());
  process.exit(0);
}
if (args.errors.length) {
  for (const error of args.errors) console.error(`Fehler: ${error}`);
  console.error(usage());
  process.exit(1);
}
if (!args.version || !SEMVER.test(args.version)) {
  console.error(`Fehler: "${args.version || ''}" ist keine gültige Version (MAJOR.MINOR.PATCH, z. B. 1.20.0).`);
  console.error(usage());
  process.exit(1);
}

const newVersion = args.version;
const root = args.root ? path.resolve(args.root) : path.join(__dirname, '..');

// ---- Pflichtdateien prüfen (vor jedem Schreibzugriff) ----
const files = {};
const missing = [];
for (const relative of REQUIRED_FILES) {
  const file = readText(root, relative);
  if (!file) missing.push(relative);
  else files[relative] = file;
}
if (missing.length) {
  for (const relative of missing) console.error(`Fehler: Pflichtdatei fehlt: ${relative}`);
  abort('Es wurde keine Datei verändert.');
}

let pkg = null;
try { pkg = JSON.parse(files['package.json'].text); } catch (error) { abort('package.json ist kein gültiges JSON. Es wurde keine Datei verändert.'); }
const oldVersion = String((pkg && pkg.version) || '');
if (!SEMVER.test(oldVersion)) abort(`package.json enthält keine gültige Version (gefunden: "${oldVersion || '(fehlt)'}"). Es wurde keine Datei verändert.`);
const comparison = compareSemver(newVersion, oldVersion);
if (args.noBump) {
  if (comparison < 0) {
    abort(`Die neue Version ${newVersion} darf nicht kleiner als die aktuelle Version ${oldVersion} in package.json sein (--no-bump). Es wurde keine Datei verändert.`);
  }
} else if (comparison <= 0) {
  abort(`Die neue Version ${newVersion} muss größer als die aktuelle Version ${oldVersion} in package.json sein. Es wurde keine Datei verändert.`);
}

// ---- Release-Notes-Struktur sicher parsen (vor jedem Schreibzugriff) ----
const parsedNotes = parseReleaseNotes(files['RELEASE_NOTES.md'].text, oldVersion, newVersion);
if (!parsedNotes.ok) {
  console.error(`WARNUNG: RELEASE_NOTES.md konnte nicht sicher geparst werden: ${parsedNotes.reason}`);
  abort('RELEASE_NOTES.md bleibt unangetastet; es wurde keine Datei verändert.');
}

// ---- Git: Tag prüfen, Commits seit letztem Tag einlesen ----
const inside = runGit(root, ['rev-parse', '--is-inside-work-tree']);
if (inside.error || inside.status !== 0 || inside.stdout.trim() !== 'true') {
  abort('Zielprojekt ist kein Git-Repository (Commits/Tags nicht lesbar). Es wurde keine Datei verändert.');
}
const tagCheck = runGit(root, ['rev-parse', '-q', '--verify', `refs/tags/v${newVersion}`]);
if (!args.noBump && !tagCheck.error && tagCheck.status === 0) {
  abort(`Git-Tag v${newVersion} existiert bereits. Es wurde keine Datei verändert.`);
}
const commits = collectCommits(root);
if (!commits.ok) abort(`${commits.error} Es wurde keine Datei verändert.`);

// ---- Entwürfe im Speicher erzeugen ----
const date = todayIso();
const changelogChanges = [];
for (const [relative, lang] of [['CHANGELOG.md', 'de'], ['CHANGELOG.en.md', 'en']]) {
  const file = files[relative];
  if (hasVersionSection(file.text, newVersion)) {
    changelogChanges.push({ relative, file, skip: true, detail: `Abschnitt für ${newVersion} existiert bereits (unverändert)` });
    continue;
  }
  const section = renderChangelogSection(newVersion, date, lang, commits.groups);
  const newText = insertChangelogSection(file.text, section);
  changelogChanges.push({
    relative,
    file,
    skip: false,
    section,
    newText,
    detail: `neuen Entwurfsabschnitt "## [${newVersion}] – ${date}" vor dem obersten "## [" eingefügt`
  });
}
const changelogTexts = {};
for (const change of changelogChanges) {
  changelogTexts[change.relative] = change.skip ? change.file.text : change.newText;
}
const deSection = extractChangelogSection(changelogTexts['CHANGELOG.md'], newVersion, 'de');
const enSection = extractChangelogSection(changelogTexts['CHANGELOG.en.md'], newVersion, 'en');
if (!deSection || !enSection) {
  abort(`Changelog-Abschnitt für ${newVersion} konnte nicht ausgewertet werden (DE: ${deSection ? 'ok' : 'fehlt'}, EN: ${enSection ? 'ok' : 'fehlt'}). Es wurde keine Datei verändert.`);
}
const notesText = renderReleaseNotes(newVersion, deSection, enSection, parsedNotes);
const notesFile = files['RELEASE_NOTES.md'];

const summary = [];
if (args.noBump) summary.push('Versionsbump übersprungen (--no-bump).');
else summary.push(`Version ${oldVersion} → ${newVersion} (package.json, Manifest, READMEs)`);
for (const change of changelogChanges) summary.push(`${change.relative}: ${change.detail}`);
summary.push(`RELEASE_NOTES.md: aus den Changelog-Abschnitten abgeleitet (Titel, DE/EN-Bullets, wiederkehrende Abschnitte ab "### Downloads" erhalten)`);

const countCommits = commits.groups.feat.length + commits.groups.fix.length + commits.groups.other.length;
console.log(`Release vorbereiten: ${oldVersion} → ${newVersion} in ${root}`);
console.log(`Commits seit ${commits.lastTag || 'erstem Commit'} (${commits.range}): ${countCommits} übernommen, ${commits.ignored.length} ignoriert.`);
for (const entry of commits.ignored) console.log(`  ignoriert (${entry.reason}): ${entry.subject}`);

if (args.dryRun) {
  console.log('');
  console.log(`Dry-Run: Es wird keine Datei geschrieben. Geplante Änderungen:`);
  for (const line of summary) console.log(` - ${line}`);
  if (!args.noBump) {
    const bumpPreview = runBump(root, newVersion, true);
    if (!bumpPreview.ok) {
      console.error(bumpPreview.output);
      abort('bump-version.js lehnt den Bump ab (Dry-Run). Es wurde keine Datei verändert.');
    }
    console.log('');
    console.log('Vorschau bump-version.js (Dry-Run):');
    for (const line of bumpPreview.output.split(/\r?\n/)) console.log(`  ${line}`);
  }
  for (const change of changelogChanges) {
    if (change.skip) continue;
    console.log('');
    console.log(`Vorschau ${change.relative}:`);
    console.log(change.section.replace(/\s+$/, ''));
  }
  console.log('');
  console.log('Vorschau RELEASE_NOTES.md:');
  console.log(notesText.replace(/\s+$/, ''));
  printChecklist(newVersion);
  process.exit(0);
}

// ---- Ausführen ----
if (!args.noBump) {
  // Vorabprüfung: bump-version validiert alle Pflichtdateien, ohne zu schreiben.
  const preflight = runBump(root, newVersion, true);
  if (!preflight.ok) {
    console.error(preflight.output);
    abort('bump-version.js lehnt den Bump ab. Es wurde keine Datei verändert.');
  }
  const bumped = runBump(root, newVersion, false);
  if (!bumped.ok) {
    console.error(bumped.output);
    abort('Versionsbump fehlgeschlagen.');
  }
  console.log(bumped.output);
}

const written = [];
const backups = [];
try {
  for (const change of changelogChanges) {
    if (change.skip) continue;
    backups.push({ abs: change.file.abs, raw: fs.readFileSync(change.file.abs) });
    fs.writeFileSync(change.file.abs, change.file.bom + change.newText, 'utf8');
    written.push(change.relative);
  }
  backups.push({ abs: notesFile.abs, raw: fs.readFileSync(notesFile.abs) });
  fs.writeFileSync(notesFile.abs, notesFile.bom + notesText, 'utf8');
  written.push('RELEASE_NOTES.md');
} catch (error) {
  for (const backup of backups.reverse()) {
    try { fs.writeFileSync(backup.abs, backup.raw); } catch (restoreError) { /* egal */ }
  }
  abort(`Fehler beim Schreiben: ${error.message}`);
}

console.log('');
for (const line of summary) console.log(` - ${line}`);
console.log(`Geschrieben: ${written.join(', ') || '(keine)'}`);
printChecklist(newVersion);
process.exit(0);
