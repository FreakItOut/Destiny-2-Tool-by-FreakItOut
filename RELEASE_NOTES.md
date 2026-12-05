# Destiny 2 Tool by FreakItOut 1.18.3

[Deutsch](#deutsch) · [English](#english)

---

## Deutsch

Version 1.18.3 behebt das fehlende Taskleisten-Logo der Standard-Edition und trennt die App-IDs beider Editionen sauber.

### Behoben in 1.18.3

- **Taskleisten-Logo der Standard-Edition** – Windows löst das Icon über die App-ID (AUMID) auf. Sie war fest auf `com.freakitout.destiny2tool` gesetzt und wurde von beiden Editionen geteilt; dadurch konnte die Standard-Edition das Lenastheo-Logo oder ein generisches Fenster-Icon zeigen. Jetzt liest die App die ID aus der `package.json` der Edition (portable: EXE-Pfad) und setzt das Fenster-Icon zusätzlich explizit aus einem Multi-Size-ICO.
- **Tray-Icon bei laufendem Destiny 2** – an das neue Logo angepasst (helle Fläche, grüner Statuspunkt).

### Geändert in 1.18.3

- **Helles Taskleisten-Icon** – Logo auf heller, abgerundeter Fläche mit rotem Akzentrand; auch bei 16–32 px klar sichtbar.
- **Editionen getrennt** – eigene App-IDs und ICO-Dateien für Standard und Lenastheo.
- **Lenastheo-Icon** – eigene Multi-Size-ICO aus dem Lenastheo-Logo.

### Seit 1.12.0 dazugekommen

- **1.18** – Artefakt-Auswahl und Perks pro Reihe, Controller-Feinschliff (Guide, Klickziele) und erweiterter Smoke-Test.
- **1.17** – Artefakt-Perks im Loadout über die Bungie-API, Champion-Rahmen aus Manifest und SandboxPerks, deutsche Gehäuse-Namen.
- **1.16** – Champion-Vorschläge, HUD-Zonen und Config-Transfer ohne Tokens.
- **1.15** – Web-Reste aus Einstellungen und Controller entfernt, Händler- und Godroll-CSV.
- **1.14** – Outbox-/Queue-Badges und Installer-Upgrade-Test.
- **1.13** – Loadout-Konfliktlösung, Suche 2.0, Dashboard-Pinning und Layouts.

### Downloads

| Datei | Inhalt |
| --- | --- |
| `Destiny.2.Tool.by.FreakItOut.1.18.3.exe` | Portable Version, keine Installation nötig |
| `Destiny.2.Tool.by.FreakItOut.Setup.1.18.3.exe` | Installer |
| `com.freakitout.d2tool.streamDeckPlugin` | Optionales Stream-Deck-Plugin |
| `streamdeck-profile.json` | Passende Stream-Deck-Belegung |
| `sbom.cdx.json` | Software-Stückliste (CycloneDX) |
| `SHA256SUMS.txt` | Prüfsummen aller Dateien |

GitHub ersetzt Leerzeichen in Dateinamen durch Punkte. Die Prüfsummen in
`SHA256SUMS.txt` beziehen sich auf die Originalnamen
(`Destiny 2 Tool by FreakItOut 1.18.3.exe`).

### Voraussetzungen

- Windows 10 oder 11
- Destiny 2 im **randlosen Fenstermodus** (kein exklusives Vollbild)
- Eigener Bungie-API-Key und eigene Bungie-Anmeldung (Einstellungen → Bungie).
  Im Paket sind **keine** Zugangsdaten enthalten.

### Hinweise

- Die EXEs sind **nicht signiert**. Windows SmartScreen kann beim ersten Start eine Warnung anzeigen.
- Die portable Version legt ihre Daten im Ordner `Daten` neben der EXE ab (inkl. Konfiguration und verschlüsselter Zugangsdaten). Beim Kopieren den `Daten`-Ordner mitnehmen.
- Nach dem Update: Zeigt die Taskleiste noch das alte Icon, Windows einmal ab- und wieder anmelden oder den Explorer neu starten. Windows merkt sich Taskleisten-Icons pro App-ID.
- Prüfsummen: `SHA256SUMS.txt` herunterladen und z. B. mit `Get-FileHash .\Datei.exe -Algorithm SHA256` vergleichen.
- Vollständige Anleitung: [README](https://github.com/FreakItOut/Destiny-2-Tool-by-FreakItOut/blob/main/README.md) · Änderungen: [CHANGELOG](https://github.com/FreakItOut/Destiny-2-Tool-by-FreakItOut/blob/main/CHANGELOG.md).

### Datenschutz

Das Repository und die Release-Pakete enthalten keine API-Keys, OAuth-Tokens, Client-Secrets, Passwörter, Kontodaten oder Konfigurationsdateien. Alle Zugangsdaten bleiben lokal und werden mit Windows DPAPI verschlüsselt.

---

## English

Version 1.18.3 fixes the missing taskbar logo in the Standard Edition and cleanly separates the app IDs of both editions.

### Fixed in 1.18.3

- **Taskbar logo in the Standard Edition** – Windows resolves the icon through the App User Model ID (AUMID). It was hard-coded to `com.freakitout.destiny2tool` and shared by both editions, so the Standard Edition could show the Lenastheo logo or a generic window icon. The app now reads the ID from each edition's `package.json` (portable: executable path) and also applies the window icon explicitly from a multi-size ICO.
- **Tray icon while Destiny 2 is running** – updated to the new logo (light background, green status dot).

### Changed in 1.18.3

- **Bright taskbar icon** – logo on a light, rounded plate with a red accent border; clearly visible at 16–32 px.
- **Editions separated** – their own app IDs and ICO files for Standard and Lenastheo.
- **Lenastheo icon** – its own multi-size ICO built from the Lenastheo logo.

### Added since 1.12.0

- **1.18** – artifact selection and perks by row, controller polish (guide, click targets) and an extended smoke test.
- **1.17** – artifact perks in the loadout via the Bungie API, champion frames from manifest and sandbox perks, German socket names.
- **1.16** – champion suggestions, HUD zones and config transfer without tokens.
- **1.15** – removed web leftovers from settings and controller, vendor and god-roll CSV.
- **1.14** – outbox/queue badges and installer upgrade test.
- **1.13** – loadout conflict resolution, Search 2.0, dashboard pinning and layouts.

### Downloads

| File | Content |
| --- | --- |
| `Destiny.2.Tool.by.FreakItOut.1.18.3.exe` | Portable version, no installation required |
| `Destiny.2.Tool.by.FreakItOut.Setup.1.18.3.exe` | Installer |
| `com.freakitout.d2tool.streamDeckPlugin` | Optional Stream Deck plugin |
| `streamdeck-profile.json` | Matching Stream Deck profile |
| `sbom.cdx.json` | Software bill of materials (CycloneDX) |
| `SHA256SUMS.txt` | Checksums for all files |

GitHub replaces spaces in file names with dots. The checksums in
`SHA256SUMS.txt` refer to the original names
(`Destiny 2 Tool by FreakItOut 1.18.3.exe`).

### Requirements

- Windows 10 or 11
- Destiny 2 in **borderless windowed mode** (no exclusive fullscreen)
- Your own Bungie API key and your own Bungie login (Settings → Bungie).
  The package contains **no** credentials.

### Notes

- The executables are **not code-signed**. Windows SmartScreen may show a warning on first start.
- The portable version stores its data in the `Daten` folder next to the EXE (including configuration and encrypted credentials). Copy that folder along with the EXE.
- After the update: if the taskbar still shows the old icon, sign out and in again or restart Explorer once. Windows caches taskbar icons per app ID.
- Checksums: download `SHA256SUMS.txt` and compare with e.g. `Get-FileHash .\File.exe -Algorithm SHA256`.
- Full guide: [README.en.md](https://github.com/FreakItOut/Destiny-2-Tool-by-FreakItOut/blob/main/README.en.md) · Changes: [CHANGELOG.en.md](https://github.com/FreakItOut/Destiny-2-Tool-by-FreakItOut/blob/main/CHANGELOG.en.md).

### Privacy

The repository and release packages contain no API keys, OAuth tokens, client secrets, passwords, account data or configuration files. All credentials stay local and are encrypted with Windows DPAPI.
