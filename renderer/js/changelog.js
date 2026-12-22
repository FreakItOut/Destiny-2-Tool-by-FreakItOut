// In-App-Changelog: kurze Liste der letzten Änderungen.
import { modalOpen, modalClose } from './ui.js';

const ENTRIES = [
  ['Aufräumen & Verlauf', 'Favoriten und Loadout-Items sind beim Aufräumen standardmäßig geschützt. Sammelaktionen erscheinen als eine Gruppe im Verlauf mit „Gruppe rückgängig“; der wöchentliche Hinweis öffnet das Aufräum-Modal.'],
  ['Auto-Abgleich & Daten', 'Der Datenstatus zeigt, was der stille Abgleich gefunden hat. Konfiguration, Loadouts und Anmeldung lassen sich aus einem portablen Datenordner übernehmen (mit Sicherung).'],
  ['Bedienung', 'Alle Dialoge schließen mit ESC oder Controller-B, halten den Fokus und sind für Screenreader ausgezeichnet – auch der Fortschrittsdialog bricht damit ab.'],
  ['Sicherheit & Tests', 'Releases sind per GitHub-Attestierung und Sigstore-Signatur verifizierbar; visuelle Tests prüfen jetzt auch die englische Oberfläche auf Überläufe.']
];

function ensureChangelogModal() {
  let modal = document.querySelector('#changelogModal');
  if (modal) return modal;
  modal = document.createElement('div');
  modal.id = 'changelogModal';
  modal.className = 'onboarding-backdrop hidden';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'changelogTitle');
  modal.innerHTML = `<div class="onboarding-card"><header class="onboarding-head"><div><span class="onboarding-kicker">Updates</span><h2 id="changelogTitle">Was ist neu?</h2></div><button type="button" class="icon-btn" data-changelog-close aria-label="Schließen">✕</button></header><div class="onboarding-steps">` +
    ENTRIES.map(([title, text]) => `<div><b>${title}</b><span>${text}</span></div>`).join('') +
    `</div><footer class="onboarding-actions"><button type="button" class="btn primary" data-changelog-close>Schließen</button></footer></div>`;
  document.body.appendChild(modal);
  modal.addEventListener('click', (event) => {
    if (event.target === modal || event.target.closest('[data-changelog-close]')) closeChangelog();
  });
  return modal;
}

export function openChangelog() {
  const modal = ensureChangelogModal();
  modalOpen(modal, {
    onEscape: closeChangelog,
    initialFocus: '.onboarding-actions [data-changelog-close]'
  });
}

export function closeChangelog() {
  const modal = document.querySelector('#changelogModal');
  if (!modal) return;
  modalClose(modal);
}
