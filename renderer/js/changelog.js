// In-App-Changelog: kurze Liste der letzten Änderungen.
const ENTRIES = [
  ['Was ist neu? & Update-Hinweis', 'Nach einem Update die Neuerungen sehen; optionaler Start-Check mit Hinweis und „Was ist neu?“-Link.'],
  ['Overlay & Auto-Abgleich', 'Overlay blendet bei anderen Programmen aus und kehrt zu Destiny 2 zurück; optionaler Inventar-Abgleich im Hintergrund.'],
  ['Fortschritt & Abbrechen', 'Poststelle einsammeln, Duplikate → Tresor und Loadout-Warteschlange mit X/N und Abbrechen-Button.'],
  ['Verlauf & Aufräumen', 'Die letzten 25 Transfers/Equips rückgängig machen; Beutetasche regelbasiert mit Vorschau aufräumen.'],
  ['Controller-Kurzhilfe', 'Aktuelle Belegung als Cheat-Sheet in der Overlay-Leiste und Befehlspalette.']
];

export function openChangelog() {
  let modal = document.querySelector('#changelogModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'changelogModal';
    modal.className = 'onboarding-backdrop hidden';
    modal.innerHTML = `<div class="onboarding-card"><header class="onboarding-head"><div><span class="onboarding-kicker">Updates</span><h2>Was ist neu?</h2></div><button type="button" class="icon-btn" data-changelog-close aria-label="Schließen">✕</button></header><div class="onboarding-steps">` +
      ENTRIES.map(([title, text]) => `<div><b>${title}</b><span>${text}</span></div>`).join('') +
      `</div><footer class="onboarding-actions"><button type="button" class="btn primary" data-changelog-close>Schließen</button></footer></div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', (event) => {
      if (event.target === modal || event.target.closest('[data-changelog-close]')) modal.classList.add('hidden');
    });
  }
  modal.classList.remove('hidden');
}
