'use strict';

// ============================================================
// Bungie-Fehler-Mapper prüfen (reines Modul, kein Netz/Electron)
//  - bekannte Codes/Status → deutsche Sätze mit "(Code N)"
//  - unbekannte Codes → deutscher Generiktext + "(Code N)"
//  - Erfolg (Code 1 / Success) → leer (kein Fehler)
// Aufruf: node tools/bungie-errors-test.js
// ============================================================

const { bungieUserMessage, formatActionError } = require('../electron/bungie-errors');

let checks = 0;
let failures = 0;
function check(label, condition, detail) {
  checks += 1;
  if (condition) return;
  failures += 1;
  console.error(`FAIL ${label}${detail === undefined ? '' : ` — ${detail}`}`);
}

const notFound = formatActionError({ ErrorCode: 1623, ErrorStatus: 'ItemNotFound', Message: 'The item requested was not found' });
check('1623 wird deutsch gemappt', /nicht gefunden/i.test(notFound) && notFound.includes('(Code 1623)'), notFound);
check('1623 ohne englischen Rohtext', !/not found/i.test(notFound.replace('nicht gefunden', '')), notFound);

const noRoom = formatActionError({ ErrorCode: 1642, ErrorStatus: 'NoRoomInDestination', Message: 'There are no item slots available to transfer this item.' });
check('1642 wird als Platzproblem gemappt', /Kein Platz/i.test(noRoom) && /voll/i.test(noRoom) && noRoom.includes('(Code 1642)'), noRoom);

for (const [status, mustContain] of [
  ['ItemIsEquipped', 'angelegt'],
  ['DestinyAccountNotFound', 'Destiny-Konto'],
  ['AuthorizationRecordRevoked', 'widerrufen'],
  ['AuthorizationRecordInvalid', 'ungültig'],
  ['PerEndpointRequestThrottleExceeded', 'begrenzt gerade die Anfragen'],
  ['ThrottleLimitExceeded', 'begrenzt gerade die Anfragen'],
  ['SystemDisabled', 'deaktiviert'],
  ['ParameterParseError', 'Parameter']
]) {
  const text = bungieUserMessage({ code: 1699, status, message: 'raw english text' });
  check(`Status ${status} wird gemappt`, text.toLowerCase().includes(mustContain.toLowerCase()) && text.includes('(Code 1699)') && !text.includes('raw english'), text);
}

const unknown = bungieUserMessage({ code: 4242, status: 'SomethingNew', message: 'raw english detail' });
check('Unbekannter Code: deutscher Generiktext mit Code', /Bungie hat die Aktion abgelehnt/.test(unknown) && unknown.includes('(Code 4242)') && !unknown.includes('raw english'), unknown);

const unknownNoCode = bungieUserMessage({ status: 'SomethingNew', message: 'raw english detail' });
check('Unbekannter Status ohne Code: deutscher Generiktext', /Bungie hat die Aktion abgelehnt/.test(unknownNoCode) && !unknownNoCode.includes('raw english'), unknownNoCode);

check('Code 1 ist kein Fehler', formatActionError({ ErrorCode: 1, ErrorStatus: 'Success', Message: 'Ok' }) === '');
check('Success-Status ist kein Fehler', bungieUserMessage({ code: 0, status: 'Success' }) === '');
check('Leerer Body ohne Code gibt Generiktext', formatActionError({}) === 'Bungie hat die Aktion abgelehnt.');
check('Null-Body meldet unbekannten Fehler', formatActionError(null) === 'Unbekannter Fehler.');

// Renderer-Regexe müssen die gemappten Texte weiterhin erkennen
// (isNotFoundError / pullWithRoom-Platzprüfung in inventory.js).
check('Renderer erkennt gemapptes 1623', /not found|1623|nicht gefunden|nicht mehr gefunden/i.test(notFound));
check('Renderer erkennt gemapptes 1642 als Platzproblem', /1642|no item slots|no room|full|space|destination|kein platz|voll/i.test(noRoom));

if (failures) {
  console.error(`\n${failures} von ${checks} Prüfungen fehlgeschlagen.`);
  process.exit(1);
}
console.log(`Bungie-Fehler-Test OK: ${checks} Prüfungen.`);
