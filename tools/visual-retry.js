'use strict';

// ============================================================
// Sichtbare Wiederholungen in den Snapshot-/Visual-Tests
// ============================================================
// Einheitliches Format, damit tools/verify.js die Retries je Schritt
// auswerten und im Bericht anzeigen kann:
//   WIEDERHOLUNG: <Test> <Ziel> – Ursache: <Ursache> → erfolgreich/fehlgeschlagen
//   Wiederholungen: <N>   (am Ende jedes Laufs, auch bei 0)

function logRetry(test, target, cause, success) {
  const reason = String(cause || 'unbekannt').replace(/\s+/g, ' ').trim();
  console.log(`WIEDERHOLUNG: ${test} ${target} – Ursache: ${reason} → ${success ? 'erfolgreich' : 'fehlgeschlagen'}`);
}

function logRetrySummary(count) {
  console.log(`Wiederholungen: ${Number(count) || 0}`);
}

module.exports = { logRetry, logRetrySummary };
