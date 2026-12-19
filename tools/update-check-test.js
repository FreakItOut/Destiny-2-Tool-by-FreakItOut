'use strict';

// ============================================================
// Update-Check prüfen (nur reine Funktionen, KEIN Netz)
//  - compareVersions: SemVer-Vergleich (347/349)
//  - parseLatestRelease: Tag/URL/Zeit + updateAvailable
// Aufruf: node tools/update-check-test.js
// ============================================================

const { compareVersions, parseLatestRelease, isAutomatedRun, shouldRunStartupUpdateCheck, startupUpdatePayload } = require('../electron/update-check');

let checks = 0;
let failures = 0;
function check(label, condition, detail) {
  checks += 1;
  if (condition) return;
  failures += 1;
  console.error(`FAIL ${label}${detail === undefined ? '' : ` — ${detail}`}`);
}

check('Gleiche Version = 0', compareVersions('1.18.5', '1.18.5') === 0);
check('Neuere Minor-Version erkannt', compareVersions('1.19.0', '1.18.5') > 0);
check('Ältere Version erkannt', compareVersions('1.18.5', '1.19.0') < 0);
check('Patch-Vergleich', compareVersions('1.18.6', '1.18.5') > 0 && compareVersions('1.18.4', '1.18.5') < 0);
check('Numerisch statt lexikalisch (1.9 < 1.10)', compareVersions('1.9.0', '1.10.0') < 0);
check('Major-Vergleich', compareVersions('2.0.0', '1.99.99') > 0);
check('v-Prefix wird toleriert', compareVersions('v1.19.0', '1.18.5') > 0);
check('Fehlende Teile = 0', compareVersions('1.19', '1.19.0') === 0);
check('Ungültige Version fällt auf 0 zurück', compareVersions('', '1.0.0') < 0 && compareVersions('x', '') === 0);

const newer = parseLatestRelease(
  { tag_name: 'v1.19.0', html_url: 'https://github.com/FreakItOut/Destiny-2-Tool-by-FreakItOut/releases/tag/v1.19.0', published_at: '2026-12-20T10:00:00Z' },
  '1.18.5'
);
check('Neueres Release: updateAvailable', newer.updateAvailable === true && newer.latest === '1.19.0', JSON.stringify(newer));
check('Neueres Release: URL/Zeit übernommen', newer.url.includes('releases/tag/') && newer.publishedAt === '2026-12-20T10:00:00Z', JSON.stringify(newer));

const same = parseLatestRelease({ tag_name: 'v1.18.5', html_url: 'https://example.com/r', published_at: '' }, '1.18.5');
check('Gleiches Release: kein Update', same.updateAvailable === false && same.latest === '1.18.5', JSON.stringify(same));

const older = parseLatestRelease({ tag_name: '1.18.4', html_url: 'https://example.com/r' }, '1.18.5');
check('Älteres Release: kein Update', older.updateAvailable === false, JSON.stringify(older));

const empty = parseLatestRelease(null, '1.18.5');
check('Leere Antwort: kein Update, leere Felder', empty.updateAvailable === false && empty.latest === '' && empty.url === '', JSON.stringify(empty));

const noTag = parseLatestRelease({ html_url: 'https://example.com/r' }, '1.18.5');
check('Fehlender Tag: kein Update', noTag.updateAvailable === false && noTag.latest === '', JSON.stringify(noTag));

// Start-Check-Gating (rein, ohne Netz):
check('Start-Check: standardmäßig erlaubt', shouldRunStartupUpdateCheck({ enabled: true, automated: false, checked: false }) === true);
check('Start-Check: Aus-Schalter blockiert', shouldRunStartupUpdateCheck({ enabled: false, automated: false, checked: false }) === false);
check('Start-Check: Smoke/Screenshot blockiert', shouldRunStartupUpdateCheck({ enabled: true, automated: true, checked: false }) === false);
check('Start-Check: nur einmal pro Sitzung', shouldRunStartupUpdateCheck({ enabled: true, automated: false, checked: true }) === false);
check('Automatisierte Läufe erkannt', isAutomatedRun(['electron', '.', '--smoke']) && isAutomatedRun(['electron', '.', '--screenshot']) && !isAutomatedRun(['electron', '.']));
const startupPayload = startupUpdatePayload({ ok: true, current: '1.19.0', latest: '1.20.0', updateAvailable: true, url: 'https://github.com/a/b/releases/tag/v1.20.0', publishedAt: '2026-12-20T10:00:00Z' });
check('Start-Payload nur bei neuerer Version', Boolean(startupPayload) && startupPayload.latest === '1.20.0' && startupPayload.url.startsWith('https://'), JSON.stringify(startupPayload));
check('Start-Payload leer bei aktuellem Stand', startupUpdatePayload({ ok: true, current: '1.19.0', latest: '1.19.0', updateAvailable: false, url: '' }) === null);
check('Start-Payload leer bei Fehler', startupUpdatePayload({ ok: false, error: 'Netzwerk' }) === null);
const badPayload = startupUpdatePayload({ ok: true, latest: '2.0.0', updateAvailable: true, url: 'http://unsicher.example/r' });
check('Start-Payload akzeptiert nur https-Release-Links', badPayload && badPayload.url === '', JSON.stringify(badPayload));

if (failures) {
  console.error(`\n${failures} von ${checks} Prüfungen fehlgeschlagen.`);
  process.exit(1);
}
console.log(`Update-Check-Test OK: ${checks} Prüfungen.`);
