# Destiny 2 Tool by FreakItOut 1.18.5

[Deutsch](#deutsch) · [English](#english)

---

## Deutsch

Version 1.18.5 behebt das Verschieben aus der Poststelle und die anschließende Fehlermeldung „The item requested was not found. (Code 1623)“.

### Behoben in 1.18.5

- **Poststelle-Items verschieben** – Ziehen aus der Poststelle nutzt jetzt `PullFromPostmaster` statt `TransferItem`. Bungie lehnt `TransferItem` für Poststelle-Items mit 1623 ab. Tresor und andere Charaktere funktionieren weiterhin, inklusive Platzschaffen in der Beutetasche.
- **Anzeige aktualisiert sich sofort** – Nach jedem erfolgreichen Teilschritt wird die Liste direkt aktualisiert. Ein verzögerter Bungie-Profilstand setzt einen frischen Zug 10 Sekunden lang nicht mehr zurück.
- **1623 sauber behandelt** – Ist ein Item bei Bungie nicht mehr auffindbar, wird es aus der alten Liste entfernt, still neu synchronisiert und eine deutsche Meldung angezeigt. Kein Offline-Ausgang, keine englische Rohmeldung.

### Downloads

| Datei | Inhalt |
| --- | --- |
| `Destiny.2.Tool.by.FreakItOut.1.18.5.exe` | Portable Version, keine Installation nötig |
| `Destiny.2.Tool.by.FreakItOut.Setup.1.18.5.exe` | Installer |
| `com.freakitout.d2tool.streamDeckPlugin` | Optionales Stream-Deck-Plugin |
| `streamdeck-profile.json` | Passende Stream-Deck-Belegung |
| `sbom.cdx.json` | Software-Stückliste (CycloneDX) |
| `SHA256SUMS.txt` | Prüfsummen aller Dateien |

GitHub ersetzt Leerzeichen in Dateinamen durch Punkte. Die Prüfsummen in
`SHA256SUMS.txt` beziehen sich auf die Originalnamen
(`Destiny 2 Tool by FreakItOut 1.18.5.exe`).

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

Version 1.18.5 fixes moving items out of the postmaster and the following error "The item requested was not found. (Code 1623)".

### Fixed in 1.18.5

- **Moving postmaster items** – Dragging from the postmaster now uses `PullFromPostmaster` instead of `TransferItem`. Bungie rejects `TransferItem` for postmaster items with 1623. The vault and other characters keep working, including making room in the backpack.
- **The list updates immediately** – After every successful partial step the list updates right away. A delayed Bungie profile no longer reverts a fresh move for 10 seconds.
- **1623 handled cleanly** – If Bungie no longer finds an item, it is removed from the old list, silently resynced and a German message is shown. No offline outbox entry, no raw English message.

### Downloads

| File | Content |
| --- | --- |
| `Destiny.2.Tool.by.FreakItOut.1.18.5.exe` | Portable version, no installation required |
| `Destiny.2.Tool.by.FreakItOut.Setup.1.18.5.exe` | Installer |
| `com.freakitout.d2tool.streamDeckPlugin` | Optional Stream Deck plugin |
| `streamdeck-profile.json` | Matching Stream Deck profile |
| `sbom.cdx.json` | Software bill of materials (CycloneDX) |
| `SHA256SUMS.txt` | Checksums for all files |

GitHub replaces spaces in file names with dots. The checksums in
`SHA256SUMS.txt` refer to the original names
(`Destiny 2 Tool by FreakItOut 1.18.5.exe`).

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
