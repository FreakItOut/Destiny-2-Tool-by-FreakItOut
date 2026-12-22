'use strict';

// Prüft die Übernahme alter Installationsdaten nach %APPDATA%.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { migrateInstalledDataToAppData } = require('../electron/data-migration');
const { resolvePortableSource, importPortableData } = require('../electron/portable-import');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'd2-migration-'));
let checks = 0;
let failures = 0;
function check(label, condition, detail) {
  checks += 1;
  if (condition) return;
  failures += 1;
  console.error(`FAIL ${label}${detail === undefined ? '' : ` — ${detail}`}`);
}

try {
  const install = path.join(root, 'install');
  const userData = path.join(root, 'appdata', "FreakItOut's Destiny 2 Tool");
  fs.mkdirSync(path.join(install, 'Daten', 'backups'), { recursive: true });
  fs.writeFileSync(path.join(install, 'Daten', 'config.json'), '{"marker":"old"}\n', 'utf8');
  fs.writeFileSync(path.join(install, 'Daten', 'backups', 'config-old.json'), '{"backup":true}\n', 'utf8');

  const first = migrateInstalledDataToAppData({ userDataDir: userData, exeDir: install });
  check('Migration kopiert config.json', first.ok && first.copied, JSON.stringify(first));
  check('Ziel-config vorhanden', fs.existsSync(path.join(userData, 'config.json')));
  check('Ziel-config.bak vorhanden', fs.existsSync(path.join(userData, 'config.json.bak')));
  check('Backups übernommen', fs.existsSync(path.join(userData, 'backups', 'config-old.json')));

  const second = migrateInstalledDataToAppData({ userDataDir: userData, exeDir: install });
  check('Vorhandene Ziel-config wird nicht überschrieben', second.ok && !second.copied, JSON.stringify(second));
  check('Ziel-config bleibt unverändert', fs.readFileSync(path.join(userData, 'config.json'), 'utf8').includes('old'));

  const emptyInstall = path.join(root, 'empty');
  fs.mkdirSync(emptyInstall, { recursive: true });
  const third = migrateInstalledDataToAppData({ userDataDir: path.join(root, 'other'), exeDir: emptyInstall });
  check('Ohne alte Daten passiert nichts', third.ok && !third.copied, JSON.stringify(third));

  // Portable -> installiert: Quellen, Validierung, Sicherung, keine Caches/Logs.
  const portable = path.join(root, 'portable');
  const portableData = path.join(portable, 'Daten');
  fs.mkdirSync(path.join(portableData, 'backups'), { recursive: true });
  fs.mkdirSync(path.join(portableData, 'cache'), { recursive: true });
  fs.mkdirSync(path.join(portableData, 'logs'), { recursive: true });
  const portableConfigText = JSON.stringify({ marker: 'portable', appearance: { uiLanguage: 'de' } });
  fs.writeFileSync(path.join(portableData, 'config.json'), portableConfigText, 'utf8');
  fs.writeFileSync(path.join(portableData, 'backups', 'config-portable.json'), '{"backup":"portable"}\n', 'utf8');
  fs.writeFileSync(path.join(portableData, 'cache', 'cache.bin'), 'CACHE', 'utf8');
  fs.writeFileSync(path.join(portableData, 'logs', 'app.log'), 'LOG', 'utf8');
  fs.writeFileSync(path.join(portableData, 'manifest.json'), '{}', 'utf8');

  const directResolved = resolvePortableSource(portableData);
  check('Portable: Daten-Ordner erkannt',
    directResolved.ok && directResolved.configPath === path.join(portableData, 'config.json'),
    JSON.stringify(directResolved));
  const programResolved = resolvePortableSource(portable);
  check('Portable: Programmordner erkannt',
    programResolved.ok && programResolved.configPath === path.join(portableData, 'config.json'),
    JSON.stringify(programResolved));
  const missingResolved = resolvePortableSource(path.join(root, 'does-not-exist'));
  check('Portable: fehlender Ordner liefert deutsche Meldung',
    !missingResolved.ok && /nicht gefunden/.test(missingResolved.error || ''),
    String(missingResolved.error));
  const emptySource = path.join(root, 'empty-source');
  fs.mkdirSync(emptySource, { recursive: true });
  const emptyResolved = resolvePortableSource(emptySource);
  check('Portable: Ordner ohne config.json ungültig',
    !emptyResolved.ok && /config\.json/.test(emptyResolved.error || ''),
    String(emptyResolved.error));
  const brokenSource = path.join(root, 'broken-source');
  fs.mkdirSync(brokenSource, { recursive: true });
  fs.writeFileSync(path.join(brokenSource, 'config.json'), '{kaputt', 'utf8');
  const brokenResolved = resolvePortableSource(brokenSource);
  check('Portable: ungültige config.json abgelehnt',
    !brokenResolved.ok && /beschädigt|ungültig/.test(brokenResolved.error || ''),
    String(brokenResolved.error));

  const target = path.join(root, 'portable-target');
  fs.mkdirSync(target, { recursive: true });
  fs.writeFileSync(path.join(target, 'config.json'), '{"marker":"existing"}', 'utf8');
  let backupCalls = 0;
  const backupEntry = path.join(root, 'backup-entry.json');
  const imported = importPortableData({
    sourcePath: portable,
    targetDir: target,
    createBackup: () => { backupCalls += 1; return { ok: true, file: backupEntry }; }
  });
  check('Portable: Import aus Programmordner',
    imported.ok && imported.source === path.join(portableData, 'config.json') &&
    imported.backup === backupEntry && backupCalls === 1,
    JSON.stringify(imported));
  check('Portable: Ziel-config ersetzt',
    JSON.parse(fs.readFileSync(path.join(target, 'config.json'), 'utf8')).marker === 'portable');
  const beforeFile = path.join(target, 'config.json.before-portable-import');
  check('Portable: bestehende Config gesichert',
    fs.existsSync(beforeFile) && JSON.parse(fs.readFileSync(beforeFile, 'utf8')).marker === 'existing');
  check('Portable: backups übernommen',
    fs.existsSync(path.join(target, 'backups', 'config-portable.json')));
  check('Portable: Cache/Logs nicht kopiert',
    !fs.existsSync(path.join(target, 'cache')) &&
    !fs.existsSync(path.join(target, 'logs')) &&
    !fs.existsSync(path.join(target, 'manifest.json')));

  const target2 = path.join(root, 'portable-target-2');
  fs.mkdirSync(target2, { recursive: true });
  fs.writeFileSync(path.join(target2, 'config.json'), '{"marker":"existing2"}', 'utf8');
  const imported2 = importPortableData({ sourcePath: portableData, targetDir: target2 });
  check('Portable: Import aus Daten-Ordner sichert lokal',
    imported2.ok && imported2.backup === path.join(target2, 'config.json.before-portable-import') &&
    imported2.backupCreated === true &&
    fs.readFileSync(path.join(target2, 'config.json.before-portable-import'), 'utf8').includes('existing2'),
    JSON.stringify(imported2));

  const untouched = fs.readFileSync(path.join(target2, 'config.json'), 'utf8');
  const failed = importPortableData({ sourcePath: emptySource, targetDir: target2 });
  check('Portable: Fehler verändert keine Daten',
    !failed.ok && fs.readFileSync(path.join(target2, 'config.json'), 'utf8') === untouched);
  const failedBackup = importPortableData({
    sourcePath: portableData,
    targetDir: target2,
    createBackup: () => ({ ok: false, error: 'kaputt' })
  });
  check('Portable: Import ohne Sicherung abgebrochen',
    !failedBackup.ok && /Sicherung/.test(failedBackup.error || '') &&
    fs.readFileSync(path.join(target2, 'config.json'), 'utf8') === untouched);
  const sameDir = importPortableData({ sourcePath: target2, targetDir: target2 });
  check('Portable: aktiver Datenordner wird abgelehnt',
    !sameDir.ok && /aktive Datenordner/.test(sameDir.error || ''),
    String(sameDir.error));
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}

if (failures) {
  console.error(`DATEN-MIGRATION FEHLGESCHLAGEN: ${failures} von ${checks}.`);
  process.exit(1);
}
console.log(`Daten-Migration OK: ${checks} Prüfungen.`);
