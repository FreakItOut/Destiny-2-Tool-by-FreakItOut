# Destiny 2 Tool by FreakItOut 1.19.0

[Deutsch](#deutsch) · [English](#english)

---

## Deutsch

Version 1.19.0 bringt Komfort rund ums Inventar, ein optionales Vollbild-Overlay, einen Update-Hinweis und deutsche Bungie-Fehlermeldungen.

### Neu in 1.19.0

- **Poststelle direkt im Popup verschieben** – Poststelle-Items lassen sich jetzt ohne Ziehen holen: „Auf Titan/Jäger/Warlock holen“ oder „In den Tresor“. Das Item wird zuerst in die Beutetasche geholt und danach ins Ziel bewegt.
- **Rückgängig nach Verschieben und Ausrüsten** – Der Erfolgs-Toast bietet „Rückgängig“ an: Transfer zurück an den Ursprung bzw. vorheriges Item wieder anlegen.
- **Overlay im Vollbild** – Neue Einstellung „Overlay im Vollbild (bedeckt die Taskleiste)“. Das Overlay nutzt dann den ganzen Monitor statt 88 % der Arbeitsfläche (gilt beim nächsten Öffnen).
- **Admin-Hinweis mit Neustart** – Scheitert der Fokuswechsel und das Tool läuft nicht erhöht, erscheint ein Hinweis mit „Als Administrator neu starten“ (funktioniert auch bei der portablen Version).
- **Update-Hinweis** – In den Einstellungen lässt sich manuell gegen die GitHub-Releases prüfen. Es erscheint nur ein Hinweis mit Link – kein Download, kein Auto-Update.

### Behoben in 1.19.0

- **Deutsche Bungie-Fehlermeldungen** – Häufige Fehlercodes (1623, 1642, ItemIsEquipped, Anmeldung, Rate-Limit, Wartung …) erscheinen auf Deutsch mit `(Code N)`; der englische Rohtext landet im Log.
- **Fokus-Guard und Taskleiste** – Bei geöffnetem Overlay wird der Fokus nicht mehr zurückgeholt, solange Taskleiste, Startmenü oder Suche im Vordergrund sind.
- **Übersetzungslücken** – Fehlende englische Texte werden zur Laufzeit erkannt; mehrere Lücken wurden geschlossen.

### Downloads

| Datei | Inhalt |
| --- | --- |
| `Destiny.2.Tool.by.FreakItOut.1.19.0.exe` | Portable Version, keine Installation nötig |
| `Destiny.2.Tool.by.FreakItOut.Setup.1.19.0.exe` | Installer |
| `com.freakitout.d2tool.streamDeckPlugin` | Optionales Stream-Deck-Plugin |
| `streamdeck-profile.json` | Passende Stream-Deck-Belegung |
| `sbom.cdx.json` | Software-Stückliste (CycloneDX) |
| `SHA256SUMS.txt` | Prüfsummen aller Dateien |

GitHub ersetzt Leerzeichen in Dateinamen durch Punkte. Die Prüfsummen in
`SHA256SUMS.txt` beziehen sich auf die Originalnamen
(`Destiny 2 Tool by FreakItOut 1.19.0.exe`).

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

Version 1.19.0 adds inventory convenience, an optional fullscreen overlay, an update notice and German Bungie error messages.

### New in 1.19.0

- **Move postmaster items directly from the popup** – Postmaster items can now be collected without dragging: "Pull to Titan/Hunter/Warlock" or "To the vault". The item is pulled to the backpack first and then moved to the target.
- **Undo after moving and equipping** – The success toast offers "Undo": the transfer goes back to its origin or the previous item is equipped again.
- **Fullscreen overlay** – New setting "Overlay in fullscreen (covers the taskbar)". The overlay then uses the whole monitor instead of 88 % of the work area (applies next time it opens).
- **Admin hint with restart** – If focus switching fails and the tool is not elevated, a hint with "Restart as administrator" appears (also works for the portable version).
- **Update notice** – The settings offer a manual check against GitHub releases. It only shows a notice with a link – no download, no auto-update.

### Fixed in 1.19.0

- **German Bungie error messages** – Common error codes (1623, 1642, ItemIsEquipped, login, rate limit, maintenance …) are shown in German with `(Code N)`; the raw English text goes to the log.
- **Focus guard and taskbar** – While the overlay is open, focus is no longer taken back while the taskbar, Start menu or search are in the foreground.
- **Translation gaps** – Missing English texts are detected at runtime; several gaps were closed.

### Downloads

| File | Content |
| --- | --- |
| `Destiny.2.Tool.by.FreakItOut.1.19.0.exe` | Portable version, no installation required |
| `Destiny.2.Tool.by.FreakItOut.Setup.1.19.0.exe` | Installer |
| `com.freakitout.d2tool.streamDeckPlugin` | Optional Stream Deck plugin |
| `streamdeck-profile.json` | Matching Stream Deck profile |
| `sbom.cdx.json` | Software bill of materials (CycloneDX) |
| `SHA256SUMS.txt` | Checksums for all files |

GitHub replaces spaces in file names with dots. The checksums in
`SHA256SUMS.txt` refer to the original names
(`Destiny 2 Tool by FreakItOut 1.19.0.exe`).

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
