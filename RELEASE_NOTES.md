# Destiny 2 Tool by FreakItOut 1.20.0

[Deutsch](#deutsch) · [English](#english)

---

## Deutsch

Version 1.20.0 macht Sammelaktionen und das Overlay komfortabler: Fortschritt mit Abbrechen, Inventar-Verlauf mit Undo, Beutetasche aufräumen, „Was ist neu?“ nach Updates und ein optionaler Auto-Abgleich.

### Neu in 1.20.0

- **„Was ist neu?“ nach einem Update** – Nach einem Versionswechsel zeigt das Tool einmalig die Neuerungen (nicht beim Erststart).
- **Overlay blendet sich bei anderen Programmen aus** – Neue Option „Overlay ausblenden, wenn ein anderes Programm im Vordergrund ist“. Das Overlay kehrt automatisch zurück, sobald Destiny 2 wieder aktiv ist.
- **Automatischer Abgleich im Overlay** – Optional aktualisiert das Tool das Inventar während des Spiels (Aus / 60 / 120 / 300 s), still und ohne Popup oder Scrollposition zu verlieren. Neue Poststellen-Items werden gemeldet.
- **Update-Hinweis** – Optionaler stiller Check beim Start (abschaltbar) und Toast mit „Was ist neu?“ und „Release öffnen“. Weiterhin kein Download und kein Auto-Update.
- **Fortschritt und Abbrechen** – „Poststelle einsammeln“, „Duplikate → Tresor“ und die Loadout-Warteschlange zeigen jetzt X/N und das aktuelle Item und lassen sich abbrechen.
- **Inventar-Verlauf mit Undo-Stack** – Die letzten 25 Transfers und Ausrüstungswechsel mit Zeit, Ziel und Status; einzeln rückgängig machen oder „Alle rückgängig“.
- **Beutetasche aufräumen mit Vorschau** – Regelbasiert (Godrolls, Champion-Brecher, Notizen, Mindest-Power) mit abwählbarer Vorschau, Fortschritt und Undo.
- **Controller-Kurzhilfe** – Cheat-Sheet mit der aktuellen Belegung (Overlay-Leiste „?“ und Befehlspalette). Bei verdecktem Overlay erklärt ein Hinweis, dass die Guide-Taste das Overlay öffnet.

### Technik in 1.20.0

- Neues Werkzeug `npm run release:prepare -- <version>` erzeugt Bump sowie Changelog- und Release-Notes-Entwürfe aus den Conventional Commits seit dem letzten Tag.
- Neuer GitHub-Workflow „Visual Snapshots“ (PR bei UI-Änderungen, nächtlich, manuell); Snapshots laufen mit festem Scale-Faktor 1 und fester Inhaltsgröße.
- Neue Tests: `release-prepare-test` (64 Prüfungen), App-Features 149, Update-Check 24; E2E 623 Prüfungen (STD).

### Downloads

| Datei | Inhalt |
| --- | --- |
| `Destiny.2.Tool.by.FreakItOut.1.20.0.exe` | Portable Version, keine Installation nötig |
| `Destiny.2.Tool.by.FreakItOut.Setup.1.20.0.exe` | Installer |
| `com.freakitout.d2tool.streamDeckPlugin` | Optionales Stream-Deck-Plugin |
| `streamdeck-profile.json` | Passende Stream-Deck-Belegung |
| `sbom.cdx.json` | Software-Stückliste (CycloneDX) |
| `SHA256SUMS.txt` | Prüfsummen aller Dateien |

GitHub ersetzt Leerzeichen in Dateinamen durch Punkte. Die Prüfsummen in
`SHA256SUMS.txt` beziehen sich auf die Originalnamen
(`Destiny 2 Tool by FreakItOut 1.20.0.exe`).

### Voraussetzungen

- Windows 10 oder 11
- Destiny 2 im **randlosen Fenstermodus** (kein exklusives Vollbild und kein Fenstermodus)
- Eigener Bungie-API-Key und eigene Bungie-Anmeldung (Einstellungen → Bungie).
  Im Paket sind **keine** Zugangsdaten enthalten.

### Hinweise

- Die EXEs sind **nicht signiert**. Windows SmartScreen kann beim ersten Start eine Warnung anzeigen.
- Die portable Version legt ihre Daten im Ordner `Daten` neben der EXE ab (inkl. Konfiguration und verschlüsselter Zugangsdaten). Beim Kopieren den `Daten`-Ordner mitnehmen.
- Prüfsummen: `SHA256SUMS.txt` herunterladen und z. B. mit `Get-FileHash .\Datei.exe -Algorithm SHA256` vergleichen.
- Vollständige Anleitung: [README](https://github.com/FreakItOut/Destiny-2-Tool-by-FreakItOut/blob/main/README.md) · Änderungen: [CHANGELOG](https://github.com/FreakItOut/Destiny-2-Tool-by-FreakItOut/blob/main/CHANGELOG.md).

### Datenschutz

Das Repository und die Release-Pakete enthalten keine API-Keys, OAuth-Tokens, Client-Secrets, Passwörter, Kontodaten oder Konfigurationsdateien. Alle Zugangsdaten bleiben lokal und werden mit Windows DPAPI verschlüsselt.

---

## English

Version 1.20.0 makes bulk actions and the overlay more convenient: progress with cancel, inventory history with undo, backpack cleanup, "What's new?" after updates and an optional automatic sync.

### New in 1.20.0

- **"What's new?" after an update** – After a version change the tool shows the changes once (not on first install).
- **Overlay hides for other programs** – New option "Hide overlay when another program is in the foreground". The overlay returns automatically when Destiny 2 is active again.
- **Automatic sync in the overlay** – Optionally refreshes the inventory while playing (off / 60 / 120 / 300 s), silently without losing popups or scroll position. New postmaster items are reported.
- **Update notice** – Optional silent check on startup (can be disabled) and toast with "What's new?" and "Open release". Still no download and no auto-update.
- **Progress and cancel** – "Collect postmaster", "Duplicates → vault" and the loadout queue now show X/N and the current item and can be cancelled.
- **Inventory history with undo stack** – The last 25 transfers and equips with time, target and status; undo individually or "Undo all".
- **Clean up backpack with preview** – Rule-based (god rolls, champion breakers, notes, minimum power) with deselectable preview, progress and undo.
- **Controller quick help** – Cheat sheet with the current bindings (overlay bar "?" and command palette). When the overlay is hidden, a hint explains that the Guide button opens it.

### Technical in 1.20.0

- New tool `npm run release:prepare -- <version>` creates the bump as well as changelog and release notes drafts from the Conventional Commits since the last tag.
- New GitHub workflow "Visual Snapshots" (PR on UI changes, nightly, manual); snapshots run with a fixed scale factor of 1 and a fixed content size.
- New tests: `release-prepare-test` (64 checks), app features 149, update check 24; E2E 623 checks (STD).

### Downloads

| File | Content |
| --- | --- |
| `Destiny.2.Tool.by.FreakItOut.1.20.0.exe` | Portable version, no installation required |
| `Destiny.2.Tool.by.FreakItOut.Setup.1.20.0.exe` | Installer |
| `com.freakitout.d2tool.streamDeckPlugin` | Optional Stream Deck plugin |
| `streamdeck-profile.json` | Matching Stream Deck profile |
| `sbom.cdx.json` | Software bill of materials (CycloneDX) |
| `SHA256SUMS.txt` | Checksums for all files |

GitHub replaces spaces in file names with dots. The checksums in
`SHA256SUMS.txt` refer to the original names
(`Destiny 2 Tool by FreakItOut 1.20.0.exe`).

### Requirements

- Windows 10 or 11
- Destiny 2 in **borderless windowed mode** (no exclusive fullscreen and no windowed mode)
- Your own Bungie API key and your own Bungie login (Settings → Bungie).
  The package contains **no** credentials.

### Notes

- The executables are **not code-signed**. Windows SmartScreen may show a warning on first start.
- The portable version stores its data in the `Daten` folder next to the EXE (including configuration and encrypted credentials). Copy that folder along with the EXE.
- Checksums: download `SHA256SUMS.txt` and compare with e.g. `Get-FileHash .\File.exe -Algorithm SHA256`.
- Full guide: [README.en.md](https://github.com/FreakItOut/Destiny-2-Tool-by-FreakItOut/blob/main/README.en.md) · Changes: [CHANGELOG.en.md](https://github.com/FreakItOut/Destiny-2-Tool-by-FreakItOut/blob/main/CHANGELOG.en.md).

### Privacy

The repository and release packages contain no API keys, OAuth tokens, client secrets, passwords, account data or configuration files. All credentials stay local and are encrypted with Windows DPAPI.
