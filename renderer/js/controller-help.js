// ============================================================
// Controller-Hilfe (Cheat-Sheet)
// ============================================================
// Zeigt die aktuell konfigurierten Gamepad-Belegungen dynamisch aus
// config.gamepad.bindings mit lesbaren Button-Namen.

import { BUTTONS } from './controller.js';
import { modalOpen, modalClose } from './ui.js';

const BUTTON_NAMES = BUTTONS.map((button) => button.label);
BUTTON_NAMES[8] = 'View/Back';
BUTTON_NAMES[9] = 'Menü';

const ACTION_ROWS = [
  ['click', 'Klick'],
  ['back', 'Zurück'],
  ['reload', 'Nachladen / Aktualisieren'],
  ['precision', 'Präzision'],
  ['categoryPrev', 'Kategorie zurück'],
  ['categoryNext', 'Kategorie weiter'],
  ['settings', 'Einstellungen'],
  ['hide', 'Ausblenden'],
  ['notes', 'Notizen'],
  ['hud', 'HUD (Tasten-Legende)']
];

let helpModal = null;
let helpStyleInjected = false;

function buttonName(index) {
  const value = Number(index);
  if (!Number.isInteger(value) || value < 0) return 'Nicht belegt';
  return BUTTON_NAMES[value] || `Taste ${value}`;
}

export function controllerHelpRows(config) {
  const gamepad = (config && config.gamepad) || {};
  const bindings = gamepad.bindings || {};
  const rows = ACTION_ROWS.map(([key, label]) => ({
    button: buttonName(bindings[key]),
    action: label,
    bound: Number.isInteger(Number(bindings[key])) && Number(bindings[key]) >= 0
  }));
  const combo = Array.isArray(gamepad.combo)
    ? gamepad.combo.map((index) => buttonName(index)).filter(Boolean)
    : [];
  return {
    rows,
    combo: combo.length > 1 ? combo.join(' + ') : '',
    guideShort: 'Overlay umschalten',
    guideLong: 'Einstellungen öffnen',
    note: 'Einstellungen (View/Back) nur bei sichtbarem Overlay'
  };
}

function injectHelpStyle() {
  if (helpStyleInjected || typeof document === 'undefined' || !document.head) return;
  helpStyleInjected = true;
  const style = document.createElement('style');
  style.id = 'controllerHelpCss';
  style.textContent = `
    .controller-help-card { max-width: 560px; width: min(92vw, 560px); max-height: 82vh; display: flex; flex-direction: column; gap: 10px; }
    .controller-help-body { display: flex; flex-direction: column; gap: 8px; overflow-y: auto; }
    .controller-help-table { display: flex; flex-direction: column; gap: 4px; }
    .controller-help-row { display: grid; grid-template-columns: 116px 1fr; gap: 8px; align-items: center; padding: 5px 8px; border: 1px solid #2a3548; border-radius: 6px; background: rgba(255,255,255,0.03); font-size: 12px; }
    .controller-help-row.unbound { opacity: 0.65; }
    .controller-help-key { display: inline-block; min-width: 28px; padding: 2px 6px; border: 1px solid #3a4a60; border-radius: 4px; background: rgba(255,255,255,0.06); color: #e8ecf2; text-align: center; font-size: 11px; font-weight: 700; }
    .controller-help-action { color: #dbe3ee; }
    .controller-help-guide { display: flex; flex-direction: column; gap: 4px; padding: 8px; border: 1px solid #2a3548; border-radius: 7px; font-size: 11.5px; color: #cfd7e3; }
    .controller-help-note { margin: 0; color: #f3c66a; font-size: 11px; }
  `;
  document.head.appendChild(style);
}

function ensureHelpModal() {
  if (helpModal && helpModal.isConnected) return helpModal;
  injectHelpStyle();
  helpModal = document.createElement('div');
  helpModal.id = 'controllerHelpModal';
  helpModal.className = 'modal controller-help-modal hidden';
  helpModal.setAttribute('role', 'dialog');
  helpModal.setAttribute('aria-modal', 'true');
  helpModal.setAttribute('aria-labelledby', 'controllerHelpTitle');
  helpModal.innerHTML = `<div class="modal-card controller-help-card">
    <header class="modal-head">
      <div>
        <h2 id="controllerHelpTitle">Controller-Hilfe</h2>
        <p class="modal-sub">Aktuelle Belegung aus den Einstellungen – passt sich eigenen Tasten an.</p>
      </div>
      <button type="button" class="icon-btn" data-controller-help-close aria-label="Schließen">✕</button>
    </header>
    <div class="controller-help-body" data-controller-help-body></div>
  </div>`;
  document.body.appendChild(helpModal);
  helpModal.addEventListener('click', (event) => {
    if (event.target === helpModal || event.target.closest('[data-controller-help-close]')) closeControllerHelp();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !helpModal || helpModal.classList.contains('hidden')) return;
    event.preventDefault();
    event.stopPropagation();
    closeControllerHelp();
  }, true);
  return helpModal;
}

export function openControllerHelp(getConfig) {
  const config = typeof getConfig === 'function' ? getConfig() : (getConfig || {});
  const modal = ensureHelpModal();
  const data = controllerHelpRows(config);
  const body = modal.querySelector('[data-controller-help-body]');
  if (body) {
    const rowsHtml = data.rows.map((row) => `<div class="controller-help-row${row.bound ? '' : ' unbound'}" data-help-action="${row.bound ? 'bound' : 'unbound'}">
      <span class="controller-help-key">${row.button}</span>
      <span class="controller-help-action">${row.action}</span>
    </div>`).join('');
    const comboHtml = data.combo
      ? `<div class="controller-help-row" data-help-combo="1"><span class="controller-help-key">${data.combo}</span><span class="controller-help-action">Overlay ein-/ausblenden (Kombination)</span></div>`
      : '';
    body.innerHTML = `<div class="controller-help-table">${rowsHtml}</div>` +
      `<div class="controller-help-guide">
        <div><span class="controller-help-key">Guide</span> <strong>kurz:</strong> ${data.guideShort}</div>
        <div><span class="controller-help-key">Guide</span> <strong>halten:</strong> ${data.guideLong}</div>
      </div>` +
      (comboHtml ? `<div class="controller-help-table">${comboHtml}</div>` : '') +
      `<p class="controller-help-note">${data.note}</p>`;
  }
  modalOpen(modal);
}

export function closeControllerHelp() {
  if (helpModal) modalClose(helpModal);
}
