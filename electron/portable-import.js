'use strict';

// ============================================================
// Datenübernahme portable -> installiert
// ============================================================
// Übernimmt config.json und backups/ aus einem portablen Datenordner
// (wahlweise der "Daten"-Ordner selbst oder der Programmordner mit
// Daten/config.json). Cache- und Logdateien werden nie kopiert.
// Die bestehende Konfiguration wird vor dem Ersetzen gesichert.

const fs = require('node:fs');
const path = require('node:path');

function statSafe(file) {
  try { return fs.statSync(file); } catch (error) { return null; }
}

function resolvePortableSource(sourcePath) {
  const raw = typeof sourcePath === 'string' ? sourcePath.trim() : '';
  if (!raw) return { ok: false, error: 'Kein Ordner angegeben.' };
  const resolved = path.resolve(raw);
  const stat = statSafe(resolved);
  if (!stat) return { ok: false, error: 'Der ausgewählte Ordner wurde nicht gefunden.' };
  if (!stat.isDirectory()) return { ok: false, error: 'Die Auswahl ist kein Ordner.' };
  const directConfig = path.join(resolved, 'config.json');
  const nestedDir = path.join(resolved, 'Daten');
  const nestedConfig = path.join(nestedDir, 'config.json');
  const directStat = statSafe(directConfig);
  const nestedStat = statSafe(nestedConfig);
  let dataDir = '';
  let configPath = '';
  if (directStat && directStat.isFile()) {
    dataDir = resolved;
    configPath = directConfig;
  } else if (nestedStat && nestedStat.isFile()) {
    dataDir = nestedDir;
    configPath = nestedConfig;
  } else {
    return { ok: false, error: 'Im ausgewählten Ordner wurde keine portable Konfiguration gefunden (config.json oder Daten/config.json).' };
  }
  let parsed = null;
  try {
    parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch (error) {
    return { ok: false, error: 'Die portable Konfiguration (config.json) ist beschädigt oder ungültig.' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Die portable Konfiguration (config.json) ist ungültig.' };
  }
  return {
    ok: true,
    sourcePath: resolved,
    dataDir,
    configPath,
    config: parsed,
    backupsDir: path.join(dataDir, 'backups')
  };
}

function copyDirectoryContents(sourceDir, targetDir) {
  fs.mkdirSync(targetDir, { recursive: true });
  let copied = 0;
  for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
    const source = path.join(sourceDir, entry.name);
    const target = path.join(targetDir, entry.name);
    if (entry.isDirectory()) copied += copyDirectoryContents(source, target);
    else if (entry.isFile()) {
      fs.copyFileSync(source, target);
      copied += 1;
    }
  }
  return copied;
}

function importPortableData(options = {}) {
  const targetDirRaw = typeof options.targetDir === 'string' ? options.targetDir.trim() : '';
  if (!targetDirRaw) return { ok: false, error: 'Kein Zielordner angegeben.' };
  const resolved = resolvePortableSource(options.sourcePath);
  if (!resolved.ok) return resolved;
  const targetDir = path.resolve(targetDirRaw);
  if (path.resolve(resolved.dataDir) === targetDir) {
    return { ok: false, error: 'Der ausgewählte Ordner ist bereits der aktive Datenordner.' };
  }

  let sourceBytes = null;
  try {
    sourceBytes = fs.readFileSync(resolved.configPath);
  } catch (error) {
    return { ok: false, error: 'Die portable Konfiguration konnte nicht gelesen werden.' };
  }

  // Optionale Sicherung über die bestehende Backup-Mechanik (z. B.
  // createConfigBackup in main.js). Schlägt sie fehl, wird nichts ersetzt.
  let backupPath = '';
  if (typeof options.createBackup === 'function') {
    let backupResult = null;
    try { backupResult = options.createBackup(); } catch (error) {
      return { ok: false, error: 'Sicherung der bestehenden Konfiguration fehlgeschlagen – Import abgebrochen.' };
    }
    if (!backupResult || backupResult.ok === false) {
      return { ok: false, error: 'Sicherung der bestehenden Konfiguration fehlgeschlagen – Import abgebrochen.' };
    }
    if (backupResult.file) backupPath = String(backupResult.file);
  }

  const targetConfig = path.join(targetDir, 'config.json');
  const beforePath = path.join(targetDir, 'config.json.before-portable-import');
  const tempPath = `${targetConfig}.portable-import.tmp`;
  let hadExistingConfig = false;
  try {
    fs.mkdirSync(targetDir, { recursive: true });
    const existing = statSafe(targetConfig);
    if (existing && existing.isFile()) {
      fs.copyFileSync(targetConfig, beforePath);
      hadExistingConfig = true;
      if (!backupPath) backupPath = beforePath;
    }
    let backupsCopied = 0;
    if (options.includeBackups !== false) {
      const sourceBackups = statSafe(resolved.backupsDir);
      if (sourceBackups && sourceBackups.isDirectory()) {
        backupsCopied = copyDirectoryContents(resolved.backupsDir, path.join(targetDir, 'backups'));
      }
    }
    fs.writeFileSync(tempPath, sourceBytes);
    fs.renameSync(tempPath, targetConfig);
    return {
      ok: true,
      source: resolved.configPath,
      sourceDir: resolved.dataDir,
      target: targetConfig,
      backup: backupPath,
      backupCreated: hadExistingConfig || Boolean(backupPath),
      backupsCopied
    };
  } catch (error) {
    try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch (cleanupError) { /* egal */ }
    return { ok: false, error: `Datenübernahme fehlgeschlagen: ${error.message || String(error)}` };
  }
}

module.exports = {
  resolvePortableSource,
  importPortableData
};
