'use strict';

// ============================================================
// Zentraler Bungie-Fehler-Mapper (reines Modul, kein Electron).
// Wandelt Bungie-Fehler (ErrorCode/ErrorStatus/Message aus
// Aktions-Antworten) in deutsche UI-Texte um. Der Code bleibt als
// "(Code N)" erhalten – Renderer-Regexe (z. B. isNotFoundError)
// verlassen sich darauf. Rohe englische Texte gehören ins Log,
// nicht in die Oberfläche.
// ============================================================

const MESSAGES_BY_STATUS = {
  ItemNotFound: 'Item wurde nicht gefunden – vermutlich schon verschoben.',
  NoRoomInDestination: 'Kein Platz im Ziel (Beutetasche oder Tresor ist voll).',
  ItemIsEquipped: 'Item ist angelegt und kann so nicht bewegt werden – zuerst im Spiel ablegen.',
  DestinyAccountNotFound: 'Kein Destiny-Konto für diese Anmeldung gefunden.',
  AuthorizationRecordRevoked: 'Die Bungie-Anmeldung wurde widerrufen – bitte neu anmelden.',
  AuthorizationRecordInvalid: 'Die Bungie-Anmeldung ist ungültig – bitte neu anmelden.',
  PerEndpointRequestThrottleExceeded: 'Bungie begrenzt gerade die Anfragen. In 1–2 Minuten erneut versuchen.',
  ThrottleLimitExceeded: 'Bungie begrenzt gerade die Anfragen. In 1–2 Minuten erneut versuchen.',
  SystemDisabled: 'Bungie ist gerade deaktiviert (Wartung). Später erneut versuchen.',
  ParameterParseError: 'Ungültige Anfrage an Bungie (falsche Parameter).'
};

const MESSAGES_BY_CODE = {
  1623: MESSAGES_BY_STATUS.ItemNotFound,
  1642: MESSAGES_BY_STATUS.NoRoomInDestination
};

function bungieUserMessage(input) {
  const code = Number(input && input.code) || 0;
  const status = String((input && input.status) || '');
  if (code === 1 || status === 'Success') return '';
  const mapped = MESSAGES_BY_STATUS[status] || MESSAGES_BY_CODE[code] || '';
  const base = mapped || 'Bungie hat die Aktion abgelehnt.';
  return code ? `${base} (Code ${code})` : base;
}

function formatActionError(body) {
  if (!body || typeof body !== 'object') return 'Unbekannter Fehler.';
  if (Number(body.ErrorCode) === 1) return '';
  return bungieUserMessage({ code: body.ErrorCode, status: body.ErrorStatus, message: body.Message });
}

module.exports = { bungieUserMessage, formatActionError, MESSAGES_BY_STATUS, MESSAGES_BY_CODE };
