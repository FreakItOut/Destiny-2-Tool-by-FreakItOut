# Destiny 2 Tool by FreakItOut 1.21.0

[Deutsch](#deutsch) · [English](#english)

---

## Deutsch

### Neu in 1.21.0

- **Aufräumen schützt Favoriten und Loadouts** – Zwei neue Regeln (standardmäßig
  aktiv): Favoriten und Items, die in gespeicherten Loadouts verwendet werden,
  bleiben in der Beutetasche. Items mit passendem Hash werden auch geschützt,
  wenn ein Loadout-Eintrag keine instanceId hat.
- **Sammelaktionen im Verlauf gruppiert** – Aufräumen, Duplikate → Tresor und
  Loadout-Anwenden erscheinen als eine Gruppe mit „Gruppe rückgängig“ und
  aufklappbaren Einzeleinträgen; der Verlauf hält 25 Gruppen statt 25 Einträge.
- **Aufräum-Hinweis öffnet das Aufräum-Modal** – Ein Klick auf die wöchentliche
  Benachrichtigung (oder die Toast-Aktion „Aufräumen“) öffnet das Inventar mit
  dem Aufräum-Modal für den aktiven Charakter.
- **Änderungsübersicht beim Auto-Abgleich** – Der Datenstatus zeigt, was der
  stille Abgleich gefunden hat (neue Poststellen, neue/entfernte/verschobene
  Items); Änderungen landen in der Benachrichtigungs-Historie.
- **Daten aus portabler Version übernehmen** – Einstellungen → „Daten aus
  portablem Ordner übernehmen…“ übernimmt Konfiguration, Loadouts und
  Anmeldung von der portablen Version; die bestehende Konfiguration wird
  vorher gesichert, Cache und Logs werden nicht kopiert.
- **Englischer Layout-Audit** – Visuelle Tests prüfen die englische Oberfläche
  (Overlay-Leiste, Controller-Hilfe, Inventar, Aufräumen, Verlauf,
  Einstellungen) auf Überläufe und abgeschnittene Texte.
- **Release-Herkunft verifizierbar** – Releases werden per GitHub-
  Artefakt-Attestierung (SLSA-Provenance) beglaubigt und `SHA256SUMS.txt` wird
  mit Sigstore (keyless) signiert (`SHA256SUMS.sigstore.json`).

### Behoben in 1.21.0

- **Einheitliches Modal-Verhalten** – Alle Dialoge (u. a. „Was ist neu?“,
  Aufräumen, Verlauf, Controller-Hilfe, Fortschritt) schließen mit ESC bzw.
  Controller-B, halten den Fokus gefangen, geben ihn an den Auslöser zurück,
  sind als Dialoge für Screenreader ausgezeichnet und brechen laufende
  Sammelaktionen per ESC/B ab.
- **Release-Notes aus dem Changelog** – `release:prepare` erzeugt die
  Release-Notes jetzt aus den Changelog-Abschnitten (Deutsch/Englisch) plus
  dem wiederkehrenden Boilerplate, damit beide nicht auseinanderlaufen.
- **Stille Test-Wiederholungen sichtbar** – Snapshot-Tests melden jede
  Wiederholung („WIEDERHOLUNG: …“) und zählen sie im Verify-Bericht.

### Technik in 1.21.0

- Neue Tests: Englischer Layout-Audit (`test:en-visual`) in Verify, CI,
  Release und Visual-Workflow; `data-migration-test` um Portable-Import-Helfer
  erweitert; App-Features und E2E um Modal-, Verlauf-, Schutz- und
  Diff-Prüfungen erweitert.
- `release:prepare` erzeugt Release-Notes aus dem Changelog; `release.yml`
  signiert Prüfsummen und attestiert Build-Artefakte (OIDC, ohne Secrets).

### Downloads

| Datei | Inhalt |
| --- | --- |
| `Destiny.2.Tool.by.FreakItOut.1.21.0.exe` | Portable Version, keine Installation nötig |
| `Destiny.2.Tool.by.FreakItOut.Setup.1.21.0.exe` | Installer |
| `com.freakitout.d2tool.streamDeckPlugin` | Optionales Stream-Deck-Plugin |
| `streamdeck-profile.json` | Passende Stream-Deck-Belegung |
| `sbom.cdx.json` | Software-Stückliste (CycloneDX) |
| `SHA256SUMS.txt` | Prüfsummen aller Dateien |

GitHub ersetzt Leerzeichen in Dateinamen durch Punkte. Die Prüfsummen in
`SHA256SUMS.txt` beziehen sich auf die Originalnamen
(`Destiny 2 Tool by FreakItOut 1.21.0.exe`).

### Voraussetzungen

- Windows 10 oder 11
- Destiny 2 im **randlosen Fenstermodus** (kein exklusives Vollbild und kein Fenstermodus)
- Eigener Bungie-API-Key und eigene Bungie-Anmeldung (Einstellungen → Bungie).
  Im Paket sind **keine** Zugangsdaten enthalten.

### Hinweise

- Die EXEs sind **nicht signiert**. Windows SmartScreen kann beim ersten Start eine Warnung anzeigen.
- Die portable Version legt ihre Daten im Ordner `Daten` neben der EXE ab (inkl. Konfiguration und verschlüsselter Zugangsdaten). Beim Kopieren den `Daten`-Ordner mitnehmen.
- Prüfsummen: `SHA256SUMS.txt` herunterladen und z. B. mit `Get-FileHash .\Datei.exe -Algorithm SHA256` vergleichen.
- Herkunft prüfen: `gh attestation verify <Datei> --repo FreakItOut/Destiny-2-Tool-by-FreakItOut` für die Artefakte bzw. `cosign verify-blob --bundle SHA256SUMS.sigstore.json SHA256SUMS.txt` für die Prüfsummen.
- Vollständige Anleitung: [README](https://github.com/FreakItOut/Destiny-2-Tool-by-FreakItOut/blob/main/README.md) · Änderungen: [CHANGELOG](https://github.com/FreakItOut/Destiny-2-Tool-by-FreakItOut/blob/main/CHANGELOG.md).

### Datenschutz

Das Repository und die Release-Pakete enthalten keine API-Keys, OAuth-Tokens, Client-Secrets, Passwörter, Kontodaten oder Konfigurationsdateien. Alle Zugangsdaten bleiben lokal und werden mit Windows DPAPI verschlüsselt.

---

## English

### New in 1.21.0

- **Cleanup protects favorites and loadouts** – Two new rules (enabled by
  default): favorites and items used in saved loadouts stay in the backpack.
  Items with a matching hash are also protected when a loadout entry has no
  instanceId.
- **Bulk actions grouped in history** – Cleanup, duplicates → vault and loadout
  application appear as one group with "Undo group" and expandable individual
  entries; history keeps 25 groups instead of 25 entries.
- **Cleanup reminder opens the cleanup modal** – Clicking the weekly
  notification (or the "Clean up" toast action) opens the inventory with the
  cleanup modal for the active character.
- **Change summary for automatic sync** – The data status shows what the silent
  sync found (new postmaster items, new/removed/moved items); changes are added
  to the notification history.
- **Import data from the portable version** – Settings → "Import data from
  portable folder…" imports configuration, loadouts and login from the portable
  version; the existing configuration is backed up first, cache and logs are
  not copied.
- **English layout audit** – Visual tests check the English UI (overlay bar,
  controller help, inventory, cleanup, history, settings) for overflow and
  clipped text.
- **Verifiable release origin** – Releases are attested with GitHub artifact
  attestations (SLSA provenance) and `SHA256SUMS.txt` is signed keyless with
  Sigstore (`SHA256SUMS.sigstore.json`).

### Fixed in 1.21.0

- **Unified modal behaviour** – All dialogs (e.g. "What's new?", cleanup,
  history, controller help, progress) close with ESC or controller B, trap
  focus, restore it to the trigger, expose dialog semantics to screen readers
  and cancel running bulk actions via ESC/B.
- **Release notes from the changelog** – `release:prepare` now builds the
  release notes from the changelog sections (German/English) plus the recurring
  boilerplate so both cannot drift apart.
- **Silent test retries are visible** – Snapshot tests report every retry
  ("WIEDERHOLUNG: …") and count them in the verify report.

### Technical in 1.21.0

- New tests: English layout audit (`test:en-visual`) in verify, CI, release
  and the visual workflow; `data-migration-test` extended with portable import
  helpers; app features and E2E extended with modal, history, protection and
  diff checks.
- `release:prepare` generates release notes from the changelog; `release.yml`
  signs checksums and attests build artifacts (OIDC, no secrets).

### Downloads

| File | Content |
| --- | --- |
| `Destiny.2.Tool.by.FreakItOut.1.21.0.exe` | Portable version, no installation required |
| `Destiny.2.Tool.by.FreakItOut.Setup.1.21.0.exe` | Installer |
| `com.freakitout.d2tool.streamDeckPlugin` | Optional Stream Deck plugin |
| `streamdeck-profile.json` | Matching Stream Deck profile |
| `sbom.cdx.json` | Software bill of materials (CycloneDX) |
| `SHA256SUMS.txt` | Checksums for all files |

GitHub replaces spaces in file names with dots. The checksums in
`SHA256SUMS.txt` refer to the original names
(`Destiny 2 Tool by FreakItOut 1.21.0.exe`).

### Requirements

- Windows 10 or 11
- Destiny 2 in **borderless windowed mode** (no exclusive fullscreen and no windowed mode)
- Your own Bungie API key and your own Bungie login (Settings → Bungie).
  The package contains **no** credentials.

### Notes

- The executables are **not code-signed**. Windows SmartScreen may show a warning on first start.
- The portable version stores its data in the `Daten` folder next to the EXE (including configuration and encrypted credentials). Copy that folder along with the EXE.
- Checksums: download `SHA256SUMS.txt` and compare with e.g. `Get-FileHash .\File.exe -Algorithm SHA256`.
- Verify origin: `gh attestation verify <file> --repo FreakItOut/Destiny-2-Tool-by-FreakItOut` for the artifacts or `cosign verify-blob --bundle SHA256SUMS.sigstore.json SHA256SUMS.txt` for the checksums.
- Full guide: [README.en.md](https://github.com/FreakItOut/Destiny-2-Tool-by-FreakItOut/blob/main/README.en.md) · Changes: [CHANGELOG.en.md](https://github.com/FreakItOut/Destiny-2-Tool-by-FreakItOut/blob/main/CHANGELOG.en.md).

### Privacy

The repository and release packages contain no API keys, OAuth tokens, client secrets, passwords, account data or configuration files. All credentials stay local and are encrypted with Windows DPAPI.

