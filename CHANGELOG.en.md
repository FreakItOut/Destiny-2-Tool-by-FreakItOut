# Changelog

[Deutsche Version](CHANGELOG.md)

All notable changes to this project. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the versioning
follows [Semantic Versioning](https://semver.org/).

## [1.21.0] – 2026-12-22

### New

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

### Fixed

- **Unified modal behaviour** – All dialogs (e.g. "What's new?", cleanup,
  history, controller help, progress) close with ESC or controller B, trap
  focus, restore it to the trigger, expose dialog semantics to screen readers
  and cancel running bulk actions via ESC/B.
- **Release notes from the changelog** – `release:prepare` now builds the
  release notes from the changelog sections (German/English) plus the recurring
  boilerplate so both cannot drift apart.
- **Silent test retries are visible** – Snapshot tests report every retry
  ("WIEDERHOLUNG: …") and count them in the verify report.

### Technical

- New tests: English layout audit (`test:en-visual`) in verify, CI, release
  and the visual workflow; `data-migration-test` extended with portable import
  helpers; app features and E2E extended with modal, history, protection and
  diff checks.
- `release:prepare` generates release notes from the changelog; `release.yml`
  signs checksums and attests build artifacts (OIDC, no secrets).

## [1.20.0] – 2026-12-19

### New

- **"What's new?" after an update** – After a version change the tool shows the
  changes once (not on first install).
- **Overlay hides for other programs** – New option "Hide overlay when another
  program is in the foreground"; the overlay returns automatically when Destiny 2
  is active again.
- **Automatic sync in the overlay** – Optionally refreshes the inventory while
  playing (off / 60 / 120 / 300 s), silently without losing popups or scroll
  position; new postmaster items are reported.
- **Update notice** – Optional silent check on startup (can be disabled), toast
  with "What's new?" and "Open release"; still no download or auto-update.
- **Progress and cancel** – "Collect postmaster", "Duplicates → vault" and the
  loadout queue now show X/N and the current item and can be cancelled.
- **Inventory history with undo stack** – The last 25 transfers/equips with time,
  target and status; undo individually or "Undo all".
- **Clean up backpack with preview** – Rule-based (god rolls, champion breakers,
  notes, minimum power) with deselectable preview, progress and undo.
- **Controller quick help** – Cheat sheet with the current bindings (overlay bar
  "?" and command palette); when the overlay is hidden, a hint explains that the
  Guide button opens it.

### Technical

- New tool `npm run release:prepare -- <version>` creates the bump as well as
  changelog and release notes drafts from the Conventional Commits since the last
  tag.
- New GitHub workflow "Visual Snapshots" (PR on UI changes, nightly, manual);
  snapshots run with a fixed scale factor of 1 and a fixed content size.
- New tests: `release-prepare-test` (64 checks), app features 149, update check
  24; E2E 623 checks (STD).

## [1.19.0] – 2026-12-15

### New

- **Move postmaster items directly from the popup** – A postmaster item can now
  be collected without dragging: "Pull to Titan/Hunter/Warlock" or "To the
  vault". It is pulled to the backpack first (PullFromPostmaster) and then moved
  to the target.
- **Undo after moving and equipping** – The success toast offers "Undo": the
  transfer goes back to its origin or the previous item is equipped again.
- **Fullscreen overlay** – New setting "Overlay in fullscreen (covers the
  taskbar)"; the overlay then uses the whole monitor instead of 88 % of the work
  area (applies next time it opens).
- **Admin hint with restart** – If focus switching fails and the tool is not
  elevated, a hint with "Restart as administrator" appears (also works for the
  portable version).
- **Update notice** – Manual check against GitHub releases in the settings
  (notice and link only, no download, no auto-update).

### Fixed

- **German Bungie error messages** – Common error codes (1623, 1642,
  ItemIsEquipped, login, rate limit, maintenance …) are shown in German with
  `(Code N)`; the raw English text goes to the log.
- **Focus guard and taskbar** – While the overlay is open, focus is no longer
  taken back while the taskbar, Start menu or search are in the foreground.
- **Translation gaps** – Missing English texts are detected at runtime; several
  gaps were closed.

### Technical

- New release tool `npm run bump -- <version>` updates app version, plugin
  manifest, README download names and release notes header; `release-check` now
  also requires changelog sections for the current version.
- New tests: `bungie-errors-test` (19 checks), `update-check-test` (15); app
  features 133 checks.
- E2E 598 checks (STD); additional chains character→character, postmaster→other
  character, equip failure case, undo and English runtime check.
- Visual snapshots run with a frozen clock and fixed fixtures (dialogs, pages,
  TV mode) – more stable baselines.
- Bundle budget adjusted for the new modules (Electron JS 910,000 bytes).

## [1.18.5] – 2026-12-14

### Fixed

- **Postmaster items could not be moved** – Dragging from the postmaster used
  `TransferItem`; Bungie rejects that for postmaster items with "The item
  requested was not found. (Code 1623)". The tool now uses
  `PullFromPostmaster` first (including making room); the vault and other
  characters are handled afterwards.
- **The list stayed stale after a transfer** – After every successful partial
  step (including character-to-character and vault-to-equip) the list updates
  immediately. A delayed Bungie profile can no longer revert a fresh move for
  10 seconds.
- **Error 1623** – If Bungie no longer finds an item, the tool removes it from
  the old list, silently resyncs and shows a German message instead of the raw
  English response. These cases no longer go to the offline outbox.

### Technical

- E2E covers postmaster→character, postmaster→vault, stale snapshots and 1623.
- App features test checks the pull path, the 1623 handling and the
  pending-move window.

## [1.18.4] – 2026-12-07

### Fixed

- **View/Back opened the overlay while it was hidden** – When the overlay is
  hidden in-game, controller buttons no longer trigger actions. Previously the
  default `settings` binding (View/Back) brought the overlay back through
  `showWindow()`, and A clicks could hit invisible controls. Guide (toggle
  overlay) and L3+R3 keep working.
- **Taskbar stayed visible after closing the overlay** – After hiding, the
  focus could not be returned to Destiny 2 when Windows had moved Explorer or
  the taskbar to the foreground. The tool now recognises those shell windows
  and restores the game (three attempts, 120/900/2200 ms) without stealing
  focus from a real switch to another app. The log entry names the foreground
  process and window class when it aborts.

### Technical

- E2E covers the hidden overlay state (View/Back and click must do nothing).
- App features test checks the guard and the shell exception in the focus
  script.

## [1.18.3] – 2026-12-05

### Fixed

- **Missing taskbar icon in the Standard Edition** – Windows resolves the
  taskbar icon through the App User Model ID (AUMID). It was hard-coded to
  `com.freakitout.destiny2tool` and shared by both editions, so the Standard
  Edition could show the Lenastheo logo or a generic window icon. The app now
  reads the ID from each edition's `package.json`; portable builds use the
  executable path. The main window also applies its icon explicitly from a
  multi-size ICO.
- **Tray icon while Destiny 2 is running** – updated to the new logo (light
  background, green status dot) so it no longer falls back to the old dark
  variant.

### Changed

- **Bright taskbar icon** – the logo sits on a light, rounded plate with a red
  accent border and stays clearly visible on the dark taskbar at 16–32 px.
- **Editions separated** – Standard and Lenastheo have their own app IDs and
  ICO files; no shared grouping or foreign icon anymore.
- **Lenastheo icon** – its own multi-size ICO (16–256 px) built from the
  Lenastheo logo.

### Technical

- New `tools/make-icon-assets.js` generates PNG sizes, the tray icon and the
  multi-size ICO reproducibly from a 512px master.
- New `tools/icon-assets-test.js` checks ICO frames, PNG sizes, AUMID logic
  and `asarUnpack`; it runs in verify, CI and release.
- `assets/icon.ico` is packed outside the asar via `asarUnpack`.

## [1.18.2] – 2026-11-28

### Fixed

- **A did not click while the controller test window was open** – the test
  modal intentionally blocks all input, but was not recognizable as the cause.
  Now **A and B close the test window**, and closing Settings hides it
  automatically. `isInputBlocked` checks actual visibility and the parent
  modal.
- **Combo recording could swallow keys permanently** – new safety timeout
  (6 s) and full cleanup when Settings closes; `capturing` can never get
  stuck.
- **Click target resolution** – A now uses the element under the cursor, then
  the focused element (D-pad), then the nearest snap target. "Click without
  target" is logged; the last action shows the target.
- **Smoke test** – the combo test uses XInput injection instead of a browser
  gamepad fake and is stable with a connected controller.

### Technical

- Controller navigation expanded to **48**, app features to **123** checks;
  E2E **564**, full verify **55** steps in STD and LE.

## [1.18.1] – 2026-11-27

### Fixed

- **Overlay opened when moving the analog stick** – the guide button arrived
  twice: `XInputGetStateEx` already reports it, but the raw-input guide was
  evaluated as well. Its generic HID heuristic interpreted a stick bit as the
  guide on Xbox controllers. Raw input is now only a fallback when
  `XInputGetStateEx` is unavailable; the unsafe heuristic is removed.
- **Guide toggle hardened** – toggling requires at least 90 ms hold time; the
  automatic View fallback only applies when View is not bound to an action or
  part of the combo; with the raw fallback, a press with a deflected stick is
  ignored.
- **Trigger actions** – LT/RT actions now fire on the rising edge only, not
  every frame (no more repeated firing). Scrolling remains continuous.
- **Bindings** – dead web actions (`sitePrev`, `siteNext`, `pip`,
  `unloadOthers`) removed; D-pad buttons are now clearly labelled D↑, D↓, D←,
  D→.
- **Scrolling** – the loadout sheet, champion audit, queue, offline outbox,
  HUD editor, notes and dashboard are now reachable with stick/trigger.

### Technical

- New gamepad helper self-test (prebuilt, `--selftest`) in CI and release;
  controller navigation expanded to **31**, app features to **116** checks.

## [1.18.0] – 2026-11-27

### Added

- **Artifact selection in the loadout editor** – the artifact field now opens
  a chooser with all available artifacts (backpack, equipped, vault, other
  characters), deduplicated by artifact and marked "equipped". Selecting one
  sets the loadout reference and adopts its currently plugged perks including
  their row.
- **Perk selection by row** – the perk list shows only the perks of the
  selected artifact, grouped by row/socket. One perk per row is active; a new
  selection replaces the previous perk.
- **Edit artifact** – opens the socket grid of the selected artifact and
  applies perks directly through the API.

### Changed

- "Take over artifact" now sets the reference **and** the currently plugged
  perks instead of only the reference.

### Fixed

- The perk list previously mixed the perks of **all** artifacts from inventory
  and vault, so the same perks appeared everywhere.

### Technical

- E2E expanded to **564** steps, app features to **110** checks.

## [1.17.3] – 2026-11-27

### Fixed

- **Champion detection complete** – Bungie provides the anti-champion effect
  in the name of the sandbox perk on the frame plug, not as `breakerType`:
  `[Störung] Überladung`, `[Schildbrechend] Barriere`,
  `[Taumeln] Unaufhaltsam` (English `[Disruption] Overload`,
  `[Shield-Piercing] Barrier`, `[Stagger] Unstoppable`). These tags are now
  read.
- **Weapon detection corrected** – current manifests no longer include
  category 41 on weapons; detection now uses the `WeaponPerks`/`WeaponMods`
  socket categories. This covers weapons with only a type category (e.g. SMG
  `3954685534`).
- **Manifest cache v7** – one-time rebuild so the new values arrive reliably.

### Technical

- Manifest frame test expanded to **53** checks.
- Cross-check against the real German 9.7.0.6 manifest: **3,347 of 3,347**
  real weapon definitions with an intrinsic frame get a champion (3,687
  weapon definitions total, including crafting blueprints without a frame).

## [1.17.2] – 2026-11-27

### Fixed

- **Champion detection via frame perks** – Bungie often stores the
  anti-champion effect as a perk on the intrinsic frame (e.g.
  "[Disruption] Overload"), not as `breakerType` on the plug. The app now
  also reads the perks of the frame plug (and of the weapon); item breakers
  and item perks take priority over the frame.
- **Manifest cache v6** – the item cache is bumped again so users who already
  built the v5 cache receive the new perk-breaker values (one-time rebuild).

### Technical

- Manifest frame test expanded to **35** checks (plug perk breaker, item perk
  priority, cache v6 check).

## [1.17.1] – 2026-11-27

### Fixed

- **Champion display for all weapons** – the intrinsic frame is now read
  while building the manifest, and the anti-champion type is taken directly
  from the frame plug. Weapons in the vault or older instances without live
  socket data now show their champion as well.
- **German frame names** – "Leichtes Gehäuse" (Lightweight) and
  "Hohe Durchschlagskraft" / "Hohe-Durchschlagskraft-Gehäuse" (High-Impact)
  are mapped correctly.
- **Frame in the item popup** – the header shows the frame, e.g.
  "Submachine Gun · Leichtes Gehäuse · 508 Power · Legendary", and also in
  the hover tooltip and tile title.
- **Manifest cache** – the item cache was bumped to v5 and includes the frame
  per weapon; it rebuilds once on the first inventory fetch after the update.

### Technical

- New manifest frame test with **26** checks; champion frame test expanded to
  **101** checks, E2E to **550** steps. CI and release run the manifest frame
  test.

## [1.17.0] – 2026-11-27

### Added

- **Artifact perks in loadouts** – loadouts remember the real artifact socket
  of each perk and apply all perks through the Bungie API
  (`InsertSocketPlugFree`) when applied. The result lists applied and skipped
  perks (not unlocked/tier).
- **Seasonal artifact check** – if a loadout references a different artifact
  than the equipped one, its perks are skipped cleanly; the rest of the
  loadout still applies. The artifact itself remains an in-game choice.
- **Offline queue** – stores the artifact reference and socket indices and
  applies them when the queue is retried.

### Changed

- The editor hint and apply preview no longer say "documented only":
  artifact perks are explicitly treated as an API application.

### Fixed

- The undo button in the result dialog is no longer attached to the wrong
  element; real loadout applications no longer throw an `insertBefore` error.

### Technical

- E2E expanded to **546** steps, app features to **108** checks; dialog
  baselines updated.

## [1.16.1] – 2026-11-27

### Fixed

- **Window controls** – always-on-top (pin), minimize, maximize/restore and
  close work again; double-clicking the title bar maximizes the window. The
  handlers were lost during the 1.12.0 web cleanup.
- **Reset and Xûr chips** – both chips are filled with icon and value again
  and open the dashboard or Xûr view on click (`initClock` was missing since
  1.12.0).
- **Champion detection** – the Anti-Champion 2.0 table (Update 9.7.0) is
  complete and centralized: Support counts as Overload; Precision/Adaptive,
  Lightweight/Rapid-Fire, Aggressive/High-Impact and all specialized frames
  (Area Denial, Wave, Caster, Vortex, Legacy PR-55, Disruption, Heavy Burst,
  Micro-Missile, Double Fire, Rocket-Assisted, Compressed Wave, Spread Shot,
  Dynamic/Balanced Heat, Adaptive Burst) are mapped correctly. Explicit
  Bungie breakers and manual overrides keep priority.

### Technical

- New champion frame test with **97** checks (DE/EN, priorities, word
  boundaries); app features expanded to **107** checks. CI and release run the
  champion test.

## [1.16.0] – 2026-11-27

### Added

- **Champion suggestions** – the champion audit groups weapons by weapon type
  and frame, shows a suggestion with confidence (high, medium, low) and applies
  the breaker to the whole group via "Apply all". Single assignment and undo
  remain available.
- **Free HUD placement** – chips can be assigned to the left, center or right
  zone; the gap per chip is adjustable from 0 to 32 px and takes effect
  immediately in the overlay. HUD profiles store zones and gaps.
- **Transfer configuration** – export and import settings without tokens,
  secrets, API keys, OAuth/session values, webhooks, PIN material or
  machine-specific paths. A preview appears before applying; a backup is
  created automatically before an import.

### Changed

- The focus chip in the overlay updates immediately on overlay changes instead
  of waiting for the next interval.

### Technical

- E2E expanded to **539** steps; new configuration transfer test with **95**
  checks. New config keys `overlay.chipZones` and `overlay.chipGaps`; visual
  references updated.

## [1.15.0] – 2026-11-27

### Removed

- **Dead web paths in settings** – the remaining web/site functions
  (keep-alive, zoom, dark mode, reader mode, blocker, auto-refresh, error
  radar, category order, custom sites) are gone from `settings.js`; the file
  shrinks by about 600 lines.
- **Controller webview helpers** – mouse/drag helpers and `api.webviewInput`
  are deleted. Mouse, click, scroll, snap, buttons and axes are unchanged.
- **Web bindings** – `sitePrev`, `siteNext`, `pip` and `unloadOthers` are
  removed from the controller bindings.

### Added

- **CSV export** – vendor offers and godroll/wishlist hits can be saved as
  CSV (semicolon, UTF-8 BOM, date in the file name).

### Changed

- The controller action `reload` is now labelled "Refresh inventory".

## [1.14.0] – 2026-11-27

### Added

- **Live badges for outbox and loadout queue** – the local API serves
  `/key/outbox` and `/key/loadoutqueue` plus matching SVG badges; `/state`
  and `/state.txt` include both values. The renderer is queried in one batch
  with a short cache; without a window the last known value stays (`—` while
  unknown). The Stream Deck plugin and docs cover the new keys.
- **Installer upgrade test** – a new test compiles the real NSIS migration
  code into an isolated mini installer and checks migration,
  `config.json.bak`, backups and "never overwrite a newer config". The release
  also runs a real setup upgrade in a temporary folder; an old setup version
  can be supplied via `D2_OLD_SETUP_EXE`.

### Changed

- **CI and release** run the upgrade test; `verify` gained a direct Node step
  without a `package.json` change.

### Technical

- Stream Deck API expanded to **110** commands, installer upgrade test with
  **20** checks.

## [1.13.0] – 2026-11-27

### Added

- **Conflict resolution in the loadout queue** – failed entries now offer
  "Resolve conflicts". The fix pulls missing items from the vault or
  inventory, stashes a blocking exotic from the same slot into the vault
  (using a safe replacement), and returns the entry to pending. Cases that
  cannot be resolved (multiple exotics, wrong class) state the reason.
- **Global search 2.0** – the command palette also searches notes, checklist
  items, settings tabs and every tool page. Hits show a context hint; keyboard
  handling is unchanged.
- **Dashboard layouts** – cards can be pinned and move to the front. Named
  layouts store hidden cards, order, card sizes and pins, and can be applied
  or deleted at any time.

### Technical

- E2E expanded to **527** steps (conflict hint, pinning, layouts).

## [1.12.0] – 2026-11-26

### Removed

- **Last web remainder** – the `web` no-op stub, category/site data and the
  related functions (URL bar, find, mute, history, tab context menu, PiP,
  auto-refresh) are gone from `app.js`. It shrinks from ~143 KB to ~98 KB.
- **Controller** no longer receives a `getActiveWebview` option; webview
  paths are permanently inactive.
- **Settings** no longer get a category/web provider; the remaining web
  functions are dead paths without data.

### Changed

- **Smoke diagnostics** no longer expect categories/tabs.
- **Dashboard** opens news links directly in the default browser.
- App feature test expanded to **105** checks.

## [1.11.0] – 2026-11-26

### Added

- **Bungie icon cache** – item, perk and vendor images are downloaded once
  and stored under `%APPDATA%\...\cache\icons`. A `d2icon:` handler serves
  them locally; the cache is pruned above 6,000 files.
- **Icon placeholder** – image areas show a subtle gradient while loading
  instead of an empty hole.
- **Render budget** – the first inventory render measures itself
  (`__D2_FIRST_RENDER_MS__`, 3,000 ms budget); E2E fails if the budget is
  exceeded.
- **Icon cache test** – checks scheme, redirect, CSP, placeholder and cache
  limit.

### Technical

- E2E expanded to **518** steps, app features to **103** checks.

## [1.10.0] – 2026-11-26

### Added

- **OR search** – `Testgewehr OR Granaten-Arme` matches both terms; quotes
  and operators still work.
- **Data migration as a module** – the adoption of old installation data is
  tested in isolation (copy, `.bak`, no overwrite, empty source).
- **Local API/Stream Deck** – new actions `/action/outbox/open`,
  `/action/outbox/send`, `/action/loadout/queue` and
  `/action/champion-audit`.
- **Full-shell smoke** – the smoke test also checks the offline outbox,
  loadout queue and champion audit panels.

### Changed

- **Release workflow** verifies the built checksums and runs the portable
  smoke since 1.9.0; data migration is now a separate CI step.
- E2E expanded to **517** steps, app features to **101** checks.

## [1.9.0] – 2026-11-26

### Added

- **Config recovery** – the last valid `config.json` is kept as `.bak` before
  every save; a broken file is restored from it first. The installer also
  writes a `.bak` when migrating.
- **Persistent loadout queue** – pending entries survive a restart and are
  resumed deliberately with “Resume”.
- **Offline outbox expanded** – conflict preview per action, exponential
  backoff with a next-attempt time, plus lock/unlock and mod-socket actions.
- **Search 2.0** – matches are highlighted in the item popup and perk names;
  saved searches can be renamed, deleted individually or all at once.
- **Champion audit with undo** – corrections can be reverted in one click.
- **HUD editor** – chips can be dragged directly in the overlay bar; each chip
  can be set to “Always / PvE / PvP”.
- **Dashboard** – per-card size (Alt+right-click), a “Today” layout and a PNG
  export of the visible dashboard.
- **Command palette** – commands for sending/opening the outbox, the loadout
  queue and the champion audit.

### Changed

- **English dictionary loads on demand** – German startup no longer loads the
  356 KB file.
- **Release workflow** also verifies the built checksums and runs a portable
  smoke test on the real build artifacts.
- HUD panel focus, `aria-modal` and reduced-motion rules added.

### Technical

- E2E expanded to **516** steps, app features to **98** checks.
- Config test covers recovery from `config.json.bak`.

## [1.8.1] – 2026-11-26

### Fixed

- **Setup updates keep user data and the Bungie login** – the installed
  version now always stores its data in
  `%APPDATA%\FreakItOut's Destiny 2 Tool`, never in the installation folder.
  Setup updates therefore no longer replace the configuration or encrypted
  tokens.
- **Automatic migration of old installation data** – existing
  `Daten\config.json` and backups from older installs are copied once to
  `%APPDATA%` during setup or on first start; an existing newer configuration
  is never overwritten.
- **Uninstall keeps the data** – `deleteAppDataOnUninstall` is explicitly
  disabled; delete the data folder manually to remove everything.
- **Portable detection unchanged** – the portable EXE still uses the `Daten`
  folder next to the EXE.
- Version **1.8.1**.

## [1.8.0] – 2026-11-26

### Added

- **Offline outbox with detail panel** – pending transfers and equips can be
  retried, removed and reordered individually. Before sending, the app checks
  whether the action is still needed (item already at the target, no longer
  present).
- **Loadout queue panel** – pause/resume, reorder entries, retry failures,
  remove single entries and clear finished ones.
- **HUD editor expanded** – drag & drop or ↑/↓ reordering, per-chip size and
  colour, profiles per monitor/DPI, JSON export/import.
- **Champion audit** – a single view of all weapons without a detected
  breaker with bulk assignment plus override import/export.
- **Search 2.0** – matches are highlighted in the tooltip; the filter menu
  explains all operators and examples.
- **Release workflow** – `v*` tags build portable, setup, plugin, SBOM and
  checksums automatically and attach them to the GitHub release.

### Changed

- **Settings load only when opened** (dynamic import); the key bindings live
  in a small dedicated file.
- **HUD code moved** to `renderer/js/overlay-hud.js`.
- **Smoke test** now checks the full navigation
  dashboard → inventory → tools and the HUD editor.
- **Visual baselines** extended with dashboard and settings.

### Removed

- The hidden settings pages **“Websites”** and **“Custom sites”** including
  their UI wiring. The app only shows its own views.

### Technical

- App feature test expanded to **91** checks, E2E to **512** steps.

## [1.7.0] – 2026-11-26

### Added

- **Offline outbox** – failed transfers and equips are buffered locally and
  retried on the next connection, on refresh, or via button. A visible bar
  shows the count and last error, with “Send now” and “Discard” actions.
- **HUD editor in the overlay** – reorder chips with ↑/↓, hide them
  individually, choose Small/Normal/Large/XL, save profiles (All/PvP/Raid),
  apply them, and optionally switch automatically by detected activity.
  “Reset” restores the default layout.
- **Dashboard cards** – size S/M/L, a live filter across all cards with a
  match count, and a **PNG export** for the activity analytics.
- Version **1.7.0**.

### Changed

- The overlay chip order now covers every chip: reset, weekly, stopwatch,
  session, status, champion, battery, vault, mini dashboard and focus.
- The chip order in settings lists the same elements.

### Removed

- The invisible legacy web bar (`#legacyBrowser`) and its event wiring, web
  error buttons and tray page opening. The app starts without a web container;
  the smoke test no longer expects tabs.
- Dead web focus/page paths in the startup flow.

### Technical

- Portable and setup builds now use **maximum compression** and active ASAR.
- App feature test expanded to **83** checks, E2E to **495** steps.

## [1.6.0] – 2026-11-26

### Added

- **Champion audit** – the new `is:nochamp` search and “No Champion” quick
  filter show weapons without a detected breaker. Tooltip/popup now name the
  source (item data, frame, manual, none).
- **Sticky character headers** – Guardian and vault headers stay visible while
  scrolling.
- **Back-to-top button** in the inventory after 400 px of scrolling.
- **Loadout queue bar** – visible status with the current loadout, progress and
  skipped entries.
- **CSV export** for the 90-day activity history in the analytics section.
- Version **1.6.0**.

## [1.5.6] – 2026-11-26

### Changed

- **More compact inventory header** – title, subtitle and header buttons are
  flatter (smaller type, removed default margins, 26 px buttons). This gains
  an extra content row without hurting TV readability.
- Version **1.5.6**.

## [1.5.5] – 2026-11-26

### Removed

- **Empty info boxes in the inventory** – the never-filled
  `inventoryDetail` bar is removed; empty result, status and loadout bars are
  hidden instead of taking up space as empty frames.
- Version **1.5.5**.

## [1.5.4] – 2026-11-26

### Fixed

- **Champion display on all weapons** – weapons without a detected intrinsic
  breaker now show a neutral “–” with the tooltip “No Champion breaker”
  instead of no indicator at all.
- **Search filters by default** – the new “Matches only” switch hides
  non-matching tiles and empty rows; vault lists expand automatically during
  a search. The switch can restore dim-only behaviour.
- **E2E** checks the match filtering and still requires real Champion badges
  (not the neutral “–”).
- Version **1.5.4**.

## [1.5.3] – 2026-11-26

### Fixed

- **Controller could not reach all inventory elements** – focus navigation was
  limited to `#inventoryView`; title bar, app bar and overlay bar were outside.
  The D-pad now navigates the entire visible interface while hidden panels stay
  filtered out.
- **E2E** additionally checks that off-screen tiles remain focusable in
  controller mode.
- Version **1.5.3**.

## [1.5.2] – 2026-11-26

### Fixed

- **Overlay inventory was unusable** – in the overlay the inventory is now
  opaque, without duplicate title/status/legend rows and with a compact
  header. The overlay bar shrinks to the necessary actions while the
  inventory is open.
- **More items at once** – overlay tiles are 64 px and use the full cell width
  (`auto-fill`); the postmaster only shows occupied slots plus a buffer.
- **E2E** checks overlay columns, tile size and hidden bars.
- Version **1.5.2**.

## [1.5.1] – 2026-11-26

### Fixed

- **TV inventory showed too little** – tile rows now use the full cell width
  (`auto-fill` instead of three fixed columns), the postmaster renders only
  occupied slots plus a small buffer instead of 21 empty ones, and the header,
  filters and tabs are more compact in TV mode. Many more items are visible at
  once.
- **E2E** now checks the TV column count and larger TV tiles.
- Version **1.5.1**.

## [1.5.0] – 2026-11-25

### Added

- **Dashboard focus mode** – by default only Guardian, priorities, analytics
  and the weekly checklist; “Show all” reveals the remaining cards. The
  choice is saved.
- **Simple/advanced settings** – Steam Input, security and diagnostics only
  appear in advanced mode; the overlay bar stays available by default.
- **Loadout queue** – apply multiple loadouts in sequence, with progress and
  skipping of blocking conflicts.
- **Conflict detection before applying** – multiple exotics, wrong class and
  missing items are reported before applying.
- **90-day activity history** – daily aggregates are stored locally and shown
  as a trend in the analytics section.
- **SBOM** – CycloneDX file (`dist/sbom.cdx.json`) and checksum entry.
- **Tools button** in the app bar.
- **Smoke test** now checks focus mode and the slim shell.

### Fixed

- **Calendar days across daylight saving** – activity streaks and the heatmap
  use calendar days instead of 24-hour steps.

### Changed

- **More compact app bar** without a label and with reduced height.
- **CSP** only allows connections to Bungie instead of all HTTPS targets.
- Version **1.5.0**; app features **77**, E2E **482**, verify **48**.

## [1.4.0] – 2026-11-25

### Removed

- **All embedded websites** – tabs, favourites, categories, page picker,
  address bar, find-in-page, webview area and the site navigation in the
  overlay are gone. The app starts directly on the dashboard.
- **Website settings** – “Websites” and “Custom pages” are removed from the
  settings navigation; their panels are no longer shown.
- **Mini mode, split view, PiP and page zoom**, including their shortcuts and
  palette commands.
- **Webview support in the main process** (`webviewTag` disabled, frame
  sources limited to `none`) and the `/action/mini` endpoint.

### Changed

- **Slim app bar** with only inventory, checklist, overlay, notes, key legend,
  settings and help.
- **Reset/Xûr chips** open the dashboard or vendor view instead of a website;
  DIM links open in the default browser.
- Version **1.4.0**; E2E **482**, app features **73**, verify **48**.

## [1.3.0] – 2026-11-25

### Added

- **Dashboard analytics** – new “Activity analytics” card with 7/30-day KPIs
  (activities, raids/dungeons, Grandmaster, PvP incl. Trials, K/D, streak,
  play time), a 14-day bar chart, a 12-week heatmap, category distribution
  and top activities.
- **Longer activity history** – Bungie history is now loaded for all
  characters with up to 100 entries each (deduplicated, sorted by date) and
  enriched with mode type, activity type and mode category. “Last activities”
  still shows the six most recent.
- **Shared fetch** – analytics and the activity list share cache and request;
  “Reload” refreshes both cards.
- **Tests** – new analytics test (27 checks) and five E2E checks for KPIs,
  bars, heatmap and categories.

### Changed

- Version **1.3.0**; E2E now has **482 steps**, app features **73**.

## [1.2.0] – 2026-11-25

### Added

- **Inventory virtualization** – tiles have a fixed height and are only
  painted in the visible area (`content-visibility`). Building stays fast and
  the scroll height stays stable even with 1,700+ items.
- **Chunked loading** – fully expanded vault lists render 120 tiles first;
  “load 120 more” and scrolling append the next chunk. The DOM stays small and
  the scroll position is preserved.
- E2E checks for the chunk plan, the first 120-tile block and paint
  virtualization.

### Fixed

- **Scroll jump on re-render** – `overflow-anchor: none` stops growing
  off-screen rows from moving the position.
- **TV mode** – tile and grid width (76 px) match again; the fixed tile height
  is 104 px.

### Changed

- Version **1.2.0**; app feature test now has **72 checks**, E2E **477**.

## [1.1.0] – 2026-11-25

### Added

- **Stream Deck: connection action** – checks API, token and app version,
  shows status as icon/title and opens diagnostics on failure.
- **Stream Deck: encoders for loadouts, vendors and checklist** – rotate to
  select, press to apply/open/tick.
- **Stream Deck: routine recipes** – standard, postmaster, week, vendor and
  raid prep selectable in the property inspector.
- **Stream Deck: profile mode** – automatic profile switching by exact
  activity or category (PvE/PvP/Gambit).
- **Stream Deck: toggle icons** – overlay and read-only show their state as a
  coloured icon instead of text only.
- **Stream Deck: connection test** shows app and plugin version.
- **Vendor page** explains why vendors are missing (Xûr Fri–Tue, Iron Banner/
  Trials only in their week).

### Fixed

- **Umlauts/mojibake** in the Stream Deck manifest, property inspector and
  plugin labels (“Händler”, “Aktivität”, “Xûr”, “Öffnet”, “Schließt” …).
- **Mojibake in app strings** (e.g. “Größe”, “regelmäßig”, “öffentlich”)
  caused by a faulty string repair.
- **Version parity** between app and Stream Deck plugin is now checked.

### Changed

- Version **1.1.0**; Stream Deck now includes **30 actions**.

## [1.0.0] – 2026-11-25

First public release.

### Added

- **Tool center** with overview, builds, collection/cleanup, week and vendors.
- **Inventory & loadout editor** in DIM style: tiles, operator search, filter
  chips, multi-select, duplicates to vault, loadout import/export (JSON, DIM,
  d2armorpicker, guardian.report), optimizer and undo.
- **Armor 3.0** with 0–200 stat scale, gear tier, archetype, tertiary/tuning
  stat, set bonuses, masterwork planner and armor wishlist.
- **Build tools**: Champion planner, build gap analysis, breakpoint solver,
  build card as PNG/text, stat HUD.
- **Crafting and collection tools**: open patterns, red-border progress,
  material plan, triumph and collection overview, snapshot diff.
- **Vendors & Xûr**: offers and rolls, categories, sub-vendors, shopping
  optimizer, price history, watchlist and deep links.
- **Dashboard** with Guardian overview, power/infusion, Champion check,
  triumphs, collection/vault, Bungie and data status, season goals and recent
  activities.
- **Overlay** on top of the game incl. postmaster counter, overlay layouts,
  stat HUD, post-game card and auto-recap.
- **Controller support** via XInput (also without window focus), virtual
  cursor, quick menu, on-screen keyboard, calibration, noise filter and freely
  mappable buttons.
- **Stream Deck & local API** with tokens, short URLs, live keys, SVG badges,
  SSE, jobs and an optional plugin.
- **Security**: encrypted credentials (Windows DPAPI), encrypted config
  backups (AES-256-GCM), read-only mode, PIN lock and secret redaction in
  diagnostic exports.
- **Accessibility**: colour modes, high contrast, focus rings, UI zoom and
  reduced motion.

### Fixed

- **Scrolling**: the view no longer jumps to the top. Search/filter fields,
  background renders and nested renders keep the position reliably.
- **Scroll glitches**: incorrect lazy-paint heights (`content-visibility`) and
  a blurred sticky bar caused jumping layout; both were removed.
- **Small jumps after scrolling**: open disclosure panels (“Jump to …”, area
  selector) stay open after a render.
- **Controller scrolling** now works in the tool center as well.
- **Vendor images**: internal sub-shelves without icon/name are hidden;
  missing icons get a placeholder instead of a broken image.
- **Recent activities on the dashboard**: the Bungie endpoint is called via
  `/Account/`; instance ID, K/D/A and mode names are read. Activity
  definitions are cached on disk per manifest version.
- **Xûr/vendor data** loads more robustly; unavailable vendors no longer
  create empty cards.
- **Stream Deck API**: action paths, jobs and token management were unified.

### Removed

- **“Quit Destiny 2”** from the main window, overlay, settings, command
  palette and IPC. Windows denies terminating the protected game process, so
  the function was unusable. “Start Destiny 2” remains.

### Security

- The repository contains **no** API keys, OAuth tokens, client secrets,
  passwords or configuration files.
- Credentials are stored locally and encrypted only.
- `.gitignore` excludes `config.json`, `Daten/`, `dist/`, logs and local
  backups.
