# Destiny 2 Tool by FreakItOut 1.18.4

[Deutsch](#deutsch) · [English](#english)

---

## Deutsch

Version 1.18.4 behebt zwei Controller-/Overlay-Fehler: Das ausgeblendete Overlay reagiert nicht mehr auf Controller-Tasten, und die Windows-Taskleiste verschwindet nach dem Schließen wieder hinter Destiny 2.

### Behoben in 1.18.4

- **View/Back öffnete das Overlay** – Bei ausgeblendetem Overlay lösen Controller-Tasten keine Aktionen mehr aus. Die Standardbelegung `settings` (View/Back) holte das Overlay bisher über `showWindow()` zurück; auch A-Klicks trafen unsichtbare Bedienelemente. Guide und L3+R3 schalten das Overlay weiterhin um.
- **Taskleiste blieb sichtbar** – Nach dem Ausblenden blieb die Windows-Taskleiste über dem randlosen Spiel, wenn Explorer bzw. die Taskleiste kurz den Vordergrund hatten. Das Tool erkennt diese Shell-Fenster jetzt und holt Destiny 2 zurück (drei Versuche). Bei einem echten Wechsel zu einem anderen Programm wird der Fokus weiterhin nicht gestohlen.

### Downloads

| Datei | Inhalt |
| --- | --- |
| `Destiny.2.Tool.by.FreakItOut.1.18.4.exe` | Portable Version, keine Installation nötig |
| `Destiny.2.Tool.by.FreakItOut.Setup.1.18.4.exe` | Installer |
| `com.freakitout.d2tool.streamDeckPlugin` | Optionales Stream-Deck-Plugin |
| `streamdeck-profile.json` | Passende Stream-Deck-Belegung |
| `sbom.cdx.json` | Software-Stückliste (CycloneDX) |
| `SHA256SUMS.txt` | Prüfsummen aller Dateien |

GitHub ersetzt Leerzeichen in Dateinamen durch Punkte. Die Prüfsummen in
`SHA256SUMS.txt` beziehen sich auf die Originalnamen
(`Destiny 2 Tool by FreakItOut 1.18.4.exe`).

### Voraussetzungen

- Windows 10 oder 11
- Destiny 2 im **randlosen Fenstermodus** (kein exklusives Vollbild und kein Fenstermodus)
- Eigener Bungie-API-Key und eigene Bungie-Anmeldung (Einstellungen → Bungie).
  Im Paket sind **keine** Zugangsdaten enthalten.

### Hinweise

- Die EXEs sind **nicht signiert**. Windows SmartScreen kann beim ersten Start eine Warnung anzeigen.
- Die portable Version legt ihre Daten im Ordner `Daten` neben der EXE ab (inkl. Konfiguration und verschlüsselter Zugangsdaten). Beim Kopieren den `Daten`-Ordner mitnehmen.
- Bleibt die Taskleiste nach dem Schließen sichtbar, prüfe, ob Destiny 2 wirklich im randlosen Fenstermodus läuft. Im Fenstermodus bleibt die Taskleiste systembedingt sichtbar.
- Prüfsummen: `SHA256SUMS.txt` herunterladen und z. B. mit `Get-FileHash .\Datei.exe -Algorithm SHA256` vergleichen.
- Vollständige Anleitung: [README](https://github.com/FreakItOut/Destiny-2-Tool-by-FreakItOut/blob/main/README.md) · Änderungen: [CHANGELOG](https://github.com/FreakItOut/Destiny-2-Tool-by-FreakItOut/blob/main/CHANGELOG.md).

### Datenschutz

Das Repository und die Release-Pakete enthalten keine API-Keys, OAuth-Tokens, Client-Secrets, Passwörter, Kontodaten oder Konfigurationsdateien. Alle Zugangsdaten bleiben lokal und werden mit Windows DPAPI verschlüsselt.

---

## English

Version 1.18.4 fixes two controller/overlay issues: the hidden overlay no longer reacts to controller buttons, and the Windows taskbar disappears behind Destiny 2 again after closing the overlay.

### Fixed in 1.18.4

- **View/Back opened the overlay** – While the overlay is hidden, controller buttons no longer trigger actions. The default `settings` binding (View/Back) used to bring the overlay back through `showWindow()`, and A clicks could hit invisible controls. Guide and L3+R3 still toggle the overlay.
- **Taskbar stayed visible** – After hiding, the Windows taskbar stayed over the borderless game when Explorer or the taskbar briefly had the foreground. The tool now recognises those shell windows and restores Destiny 2 (three attempts). It still does not steal focus on a real switch to another app.

### Downloads

| File | Content |
| --- | --- |
| `Destiny.2.Tool.by.FreakItOut.1.18.4.exe` | Portable version, no installation required |
| `Destiny.2.Tool.by.FreakItOut.Setup.1.18.4.exe` | Installer |
| `com.freakitout.d2tool.streamDeckPlugin` | Optional Stream Deck plugin |
| `streamdeck-profile.json` | Matching Stream Deck profile |
| `sbom.cdx.json` | Software bill of materials (CycloneDX) |
| `SHA256SUMS.txt` | Checksums for all files |

GitHub replaces spaces in file names with dots. The checksums in
`SHA256SUMS.txt` refer to the original names
(`Destiny 2 Tool by FreakItOut 1.18.4.exe`).

### Requirements

- Windows 10 or 11
- Destiny 2 in **borderless windowed mode** (no exclusive fullscreen and no windowed mode)
- Your own Bungie API key and your own Bungie login (Settings → Bungie).
  The package contains **no** credentials.

### Notes

- The executables are **not code-signed**. Windows SmartScreen may show a warning on first start.
- The portable version stores its data in the `Daten` folder next to the EXE (including configuration and encrypted credentials). Copy that folder along with the EXE.
- If the taskbar stays visible after closing, check that Destiny 2 really runs in borderless windowed mode. In windowed mode the taskbar stays visible by design.
- Checksums: download `SHA256SUMS.txt` and compare with e.g. `Get-FileHash .\File.exe -Algorithm SHA256`.
- Full guide: [README.en.md](https://github.com/FreakItOut/Destiny-2-Tool-by-FreakItOut/blob/main/README.en.md) · Changes: [CHANGELOG.en.md](https://github.com/FreakItOut/Destiny-2-Tool-by-FreakItOut/blob/main/CHANGELOG.en.md).

### Privacy

The repository and release packages contain no API keys, OAuth tokens, client secrets, passwords, account data or configuration files. All credentials stay local and are encrypted with Windows DPAPI.
