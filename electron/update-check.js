'use strict';

// ============================================================
// Update-Prüfung (KEIN Auto-Update): vergleicht die eigene
// Version mit dem neuesten GitHub-Release und liefert nur einen
// Hinweis + Link. Kein Download, keine Installation, keine Auth.
// ============================================================

const https = require('node:https');

const LATEST_RELEASE_URL = 'https://api.github.com/repos/FreakItOut/Destiny-2-Tool-by-FreakItOut/releases/latest';
const CACHE_MS = 6 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8000;

function parseVersion(value) {
  const text = String(value || '').trim().replace(/^v/i, '');
  const match = text.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  if (!match) return null;
  return [Number(match[1]) || 0, Number(match[2]) || 0, Number(match[3]) || 0];
}

function compareVersions(a, b) {
  const left = parseVersion(a) || [0, 0, 0];
  const right = parseVersion(b) || [0, 0, 0];
  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) return left[index] < right[index] ? -1 : 1;
  }
  return 0;
}

function parseLatestRelease(json, currentVersion) {
  const latest = String((json && json.tag_name) || '').trim().replace(/^v/i, '');
  const url = String((json && json.html_url) || '');
  const publishedAt = String((json && json.published_at) || '');
  if (!latest) return { latest: '', updateAvailable: false, url: '', publishedAt: '' };
  return {
    latest,
    updateAvailable: compareVersions(latest, currentVersion) > 0,
    url,
    publishedAt
  };
}

let cache = { at: 0, value: null };
const STARTUP_SKIP_FLAGS = ['--smoke', '--screenshot'];

// Läufe für Tests/Screenshots dürfen beim Start kein Netz ansprechen.
function isAutomatedRun(argv) {
  const list = Array.isArray(argv) ? argv : [];
  return list.some((entry) => {
    const arg = String(entry || '').split('=')[0];
    return STARTUP_SKIP_FLAGS.includes(arg);
  });
}

// Reine Start-Gating-Logik: nur einmal, nur wenn aktiviert und kein
// automatisierter Test-/Screenshot-Lauf.
function shouldRunStartupUpdateCheck(options = {}) {
  if (!options || options.enabled === false) return false;
  if (options.automated === true) return false;
  if (options.checked === true) return false;
  return true;
}

// Nur bei tatsächlich neuerer Version ein Event-Payload liefern.
function startupUpdatePayload(result) {
  if (!result || !result.ok || result.updateAvailable !== true) return null;
  const latest = String(result.latest || '').trim();
  if (!latest) return null;
  const url = String(result.url || '').trim();
  return {
    current: String(result.current || ''),
    latest,
    url: /^https:\/\//i.test(url) ? url : '',
    publishedAt: String(result.publishedAt || '')
  };
}

function checkForUpdate(currentVersion, options = {}) {
  const force = Boolean(options && options.force);
  if (!force && cache.value && Date.now() - cache.at < CACHE_MS) {
    return Promise.resolve(cache.value);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      if (value && value.ok) cache = { at: Date.now(), value };
      resolve(value);
    };
    let request;
    try {
      request = https.get(LATEST_RELEASE_URL, {
        headers: {
          'User-Agent': 'Destiny2Tool-UpdateCheck',
          Accept: 'application/vnd.github+json'
        },
        timeout: REQUEST_TIMEOUT_MS
      }, (response) => {
        const chunks = [];
        response.on('data', (chunk) => chunks.push(chunk));
        response.on('end', () => {
          const status = Number(response.statusCode) || 0;
          if (status !== 200) {
            finish({
              ok: false,
              error: status === 403
                ? 'GitHub-Abruf abgelehnt (Rate-Limit) – später erneut versuchen.'
                : `Update-Prüfung fehlgeschlagen (HTTP ${status}).`
            });
            return;
          }
          let json;
          try {
            json = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          } catch (error) {
            finish({ ok: false, error: 'Update-Antwort konnte nicht gelesen werden.' });
            return;
          }
          const parsed = parseLatestRelease(json, currentVersion);
          if (!parsed.latest) {
            finish({ ok: false, error: 'Keine Release-Information erhalten.' });
            return;
          }
          finish({
            ok: true,
            current: String(currentVersion || ''),
            latest: parsed.latest,
            updateAvailable: parsed.updateAvailable,
            url: parsed.url,
            publishedAt: parsed.publishedAt
          });
        });
      });
    } catch (error) {
      finish({ ok: false, error: 'Update-Prüfung fehlgeschlagen (Netzwerk).' });
      return;
    }
    request.on('timeout', () => {
      try { request.destroy(new Error('timeout')); } catch (error) { /* egal */ }
    });
    request.on('error', () => {
      finish({ ok: false, error: 'Update-Prüfung fehlgeschlagen (Netzwerk).' });
    });
  });
}

module.exports = {
  compareVersions,
  parseLatestRelease,
  checkForUpdate,
  isAutomatedRun,
  shouldRunStartupUpdateCheck,
  startupUpdatePayload,
  LATEST_RELEASE_URL,
  CACHE_MS
};
