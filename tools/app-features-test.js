'use strict';

// Statische Prüfung der App-Features aus Runde 3.

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const app = read('renderer/js/app.js');
const inventory = read('renderer/js/inventory.js');
const tools = read('renderer/js/tools.js');
const checklist = read('renderer/js/checklist.js');
const main = read('electron/main.js');
const preload = read('electron/preload.js');
const settings = read('renderer/js/settings.js');
const dashboardSource = read('renderer/js/dashboard.js');
const controller = read('renderer/js/controller.js');
const index = read('renderer/index.html');
const readme = read('README.md');
const config = read('electron/config.js');
const champions = read('renderer/js/champions.js');
const overlayHud = read('renderer/js/overlay-hud.js');
const settingsBindings = read('renderer/js/settings-bindings.js');
const releaseWorkflow = read('.github/workflows/release.yml');
const xurHtml = read('renderer/xur.html');
const syncLe = read('tools/sync-le.js');
const preflight = read('tools/preflight.js');
const streamdeck = read('streamdeck/com.freakitout.d2tool.sdPlugin/bin/plugin.js');const manifest = read('streamdeck/com.freakitout.d2tool.sdPlugin/manifest.json');
const pkg = JSON.parse(read('package.json'));

let checks = 0;
let failures = 0;
function check(label, condition, detail) {
  checks += 1;
  if (condition) return;
  failures += 1;
  console.error(`FAIL ${label}${detail === undefined ? '' : ` — ${detail}`}`);
}

check('Command Palette verdrahtet', app.includes('openCommandPalette') && index.includes('commandPaletteInput'));
check('Datenstatus-Chip verdrahtet', app.includes('refreshDataStatusChip') && index.includes('dataStatusChip'));
check('Bungie-Fehlerhinweise', inventory.includes('bungieErrorHint'));
{
  // Poststelle-Drops dürfen nie direkt per TransferItem laufen
  // (Bungie 1623) – sie ziehen zuerst per PullFromPostmaster.
  const dropStart = inventory.indexOf('async function handleDrop(');
  const dropEnd = inventory.indexOf('function searchHighlightTerms()', dropStart);
  const dropBlock = dropStart >= 0 && dropEnd > dropStart ? inventory.slice(dropStart, dropEnd) : '';
  const hintStart = inventory.indexOf('function bungieErrorHint(');
  const hintEnd = inventory.indexOf('async function refresh(', hintStart);
  const hintBlock = hintStart >= 0 && hintEnd > hintStart ? inventory.slice(hintStart, hintEnd) : '';
  const refreshStart = inventory.indexOf('async function refresh(silent, options = {})');
  const refreshEnd = inventory.indexOf('function confirmAction(', refreshStart);
  const refreshBlock = refreshStart >= 0 && refreshEnd > refreshStart ? inventory.slice(refreshStart, refreshEnd) : '';
  check('Poststelle-Drop nutzt Pull-Pfad statt TransferItem',
    dropBlock.includes("sourceKind === 'postmaster'") &&
    dropBlock.includes('pullWithRoom(item, ownerCharId)') &&
    !dropBlock.includes("else if (sourceKind === 'postmaster')") &&
    dropBlock.indexOf("sourceKind === 'postmaster'") >= 0 &&
    dropBlock.indexOf('pullWithRoom(item, ownerCharId)') < dropBlock.indexOf('doTransfer(', dropBlock.indexOf("sourceKind === 'postmaster'")) &&
    dropBlock.includes('moveLocally(item, false, ownerCharId)') &&
    dropBlock.includes('rememberPendingMove'),
    dropBlock.slice(0, 120));
  check('1623 wird erkannt und deutsch gemeldet',
    inventory.includes('function isNotFoundError(') &&
    inventory.includes('not found|1623') &&
    hintBlock.includes('isNotFoundError') &&
    hintBlock.includes('Item wurde nicht gefunden') &&
    inventory.includes("handleNotFound(item, 'Transfer')") &&
    inventory.includes("handleNotFound(item, 'Ausrüsten')") &&
    inventory.includes('function handleNotFound('));
  check('pendingMoves-Fenster in refresh()',
    inventory.includes('const pendingMoves = new Map()') &&
    inventory.includes('PENDING_MOVE_MS = 10000') &&
    inventory.includes('function applyPendingMoves()') &&
    inventory.includes('function rememberPendingMove(') &&
    refreshBlock.includes('data = result') &&
    refreshBlock.includes('applyPendingMoves()') &&
    refreshBlock.indexOf('data = result') < refreshBlock.indexOf('applyPendingMoves()'));
}
check('In-Game-Drift erkannt', inventory.includes('syncBadge') && inventory.includes('Drift'));
check('Godroll-Near-Miss-Erklärung', inventory.includes('Fast-Godroll') && inventory.includes('nearGodRoll.missing'));
check('Multi-Build-Ziele', tools.includes('renderMultiBuildTargets') && tools.includes('buildTargets'));
check('Build-Snapshots', tools.includes('renderBuildSnapshots') && tools.includes('buildSnapshots'));
check('Crafting-Ziele', tools.includes('craftGoals') && tools.includes('data-craft-goal'));
check('Vendor-Budget', tools.includes('Budget für alle Einträge'));
check('Auto-Checkliste', checklist.includes('autoChecklistDone') && index.includes('checklistAuto'));
check('Auto-Lock', main.includes('startSecurityAutoLock') && main.includes('securitySetAutoLock') && settings.includes('securityAutoLock'));
check('PIN-Lockout', main.includes('securityPinFailures') && main.includes('security-pin-failed'));
check('DPI-Hotplug', main.includes('watchDisplayChanges') && main.includes('display-metrics-changed'));
check('Backup-Checksumme', main.includes('hash: crypto.createHash') && settings.includes('entry.hash'));
check('Session-Recap', tools.includes('renderSessionRecap') && tools.includes('data-session-export'));
check('Katalysator-Tracker', tools.includes('renderCatalystTracker') && tools.includes('catalystTracker'));
check('Aktivitätskalender', tools.includes('renderActivityCalendar'));
check('Inventar-Export', tools.includes('renderInventoryExport') && tools.includes('data-inventory-export'));
check('Such-Autocomplete', index.includes('inventorySearchHints') && index.includes('is:godroll'));
check('Backup-Diff-UI', settings.includes('data-backup-diff') && settings.includes('backupsDiff'));
check('Snapshot-Index', inventory.includes('ensureItemIndex') && inventory.includes('itemIndexCache'));
check('Element- und Champion-Anzeige', inventory.includes('elementName') && inventory.includes('championTypes') && inventory.includes('dinv-tag-champ') && inventory.includes('dinv-tag-elem') && inventory.includes('inventoryLegend') && main.includes('breakerType') && main.includes('def.enumValue') && main.includes('elem-icons-${version}-v2'));
check('Anti-Champion 2.0 aus dem Rahmen', champions.includes('Anti-Champion 2.0') && champions.includes('FRAME_CHAMPION_RULES') && champions.includes('frameBreakerType') && champions.includes('aggressiv') && champions.includes('rapid[\\s-]*fire'));
check('Xûr nutzt externes Stylesheet', xurHtml.includes('href="xur.css"') && !xurHtml.includes('<style>'));
check('Offline-Ausgang puffert Transfers', inventory.includes('d2tool.outbox') && inventory.includes('runOutbox') && index.includes('inventoryOutbox'));
check('HUD-Layout-Editor im Overlay', index.includes('hudEditorPanel') && overlayHud.includes('maybeApplyAutoHudProfile') && config.includes('hudAutoProfile') && settings.includes('hudScale'));
check('Dashboard-Kartengröße und -suche', dashboardSource.includes('applyDashboardCardView') && index.includes('dashCardSearch') && config.includes('dashboardCardSize'));
check('Analyse als PNG exportierbar', dashboardSource.includes('exportAnalyticsPng') && preload.includes('captureDashboard') && main.includes('dashboard:capture'));
check('Maximum-Kompression im Build', pkg.build && pkg.build.compression === 'maximum');
check('HUD-Editor ausgelagert', overlayHud.includes('createOverlayHud') && app.includes("from './overlay-hud.js'"));
check('Einstellungen lazy geladen', app.includes("import('./settings.js')") && settingsBindings.includes('BINDING_ACTIONS'));
check('Offline-Ausgang Detailpanel', inventory.includes('renderOutboxPanel') && index.includes('inventoryOutboxPanel'));
check('Loadout-Warteschlange Panel', inventory.includes('renderLoadoutQueuePanel') && index.includes('loadoutQueuePanel'));
check('Champion-Prüfung', inventory.includes('openChampionAudit') && index.includes('championAuditPanel'));
check('Item-Frame in Popup und Champion-Gruppen',
  inventory.includes('item.frame') &&
  inventory.includes('championFrameLabel') &&
  champions.includes('championFrameLabel') &&
  champions.includes('item.frame'));
check('Artefakt-Perks über die API',
  inventory.includes('Artefakt-Perks werden beim Anwenden über den Artefakt-Socket gesteckt.') &&
  inventory.includes('Artefakt-Perk(s) angewendet') &&
  inventory.includes('ist nicht ausgerüstet') &&
  !inventory.includes('Artefakt-Perks (nur dokumentiert)'));
{
  const perkPoolStart = inventory.indexOf('function perkPool()');
  const perkRowsStart = inventory.indexOf('function perkRows()');
  const perkPoolBlock = perkPoolStart >= 0 && perkRowsStart > perkPoolStart
    ? inventory.slice(perkPoolStart, perkRowsStart)
    : '';
  check('Artefakt-Auswahl im Loadout-Editor',
    inventory.includes('data-dw-artifact-select') &&
    inventory.includes("pickKind = 'artifact'") &&
    !inventory.includes("dwTileHtml(shown, 'Artefakt', { attr: 'data-dw-perks-open'") &&
    perkPoolBlock.includes('perkArtifactItem()') &&
    perkPoolBlock.includes('socketPlugsFor') &&
    !perkPoolBlock.includes('data.vault') &&
    !perkPoolBlock.includes('Object.values'));
}
check('Titelleiste: Chips und Fensterknöpfe verdrahtet',
  app.includes('initClock({') &&
  app.includes("qsa('[data-win]')") &&
  app.includes('api.windowTogglePin()') &&
  /titlebar\.addEventListener\('dblclick'/.test(app));
check('Champion-Rahmen zentralisiert',
  champions.includes('FRAME_CHAMPION_RULES') &&
  !dashboardSource.includes('function frameBreakerType') &&
  !tools.includes('legacyFrameBreakerType'));
check('Suche hervorheben', inventory.includes('highlightSearchText') && inventory.includes('dinv-mark'));
check('Release-Workflow', releaseWorkflow.includes('gh release create') && releaseWorkflow.includes('npm run dist'));
check('Web-Einstellungsseiten entfernt', !index.includes('data-settings-panel="web"') && !index.includes('data-settings-panel="custom"'));
check('Config-Rettung aus .bak', config.includes('config.json.bak') && config.includes('repairedFrom = \'config.json.bak\''));
check('Loadout-Warteschlange persistent', inventory.includes('LOADOUT_QUEUE_KEY') && inventory.includes('readStoredLoadoutQueue'));
check('Outbox mit Backoff und Konfliktvorschau', inventory.includes('nextTryAt') && inventory.includes('outboxConflictText'));
check('Englische Übersetzung lazy', index.indexOf('i18n-en.js') < 0 && read('renderer/js/i18n.js').includes('ensureDictionary'));
check('HUD-Regeln und Overlay-Drag', overlayHud.includes('chipRules') && overlayHud.includes("bar.addEventListener('drop'"));
check('Dashboard-Karten einzeln und Heute-Ansicht', dashboardSource.includes('dashboardCardSizes') && index.includes('value="today"'));
check('Befehlspalette für Ausgang/Queue/Champion', app.includes('d2-outbox-send') && app.includes('d2-loadout-queue-open') && app.includes('d2-champion-audit-open'));
check('ODER-Suche in der Inventarsuche', inventory.includes('splitOrGroups') && inventory.includes('matchGroups.some'));
check('Daten-Migration als eigenes Modul', read('electron/data-migration.js').includes('migrateInstalledDataToAppData'));
check('Lokale API für Ausgang/Queue/Champion', read('electron/api-commands.js').includes('/action/outbox/send') && read('electron/api-commands.js').includes('/action/loadout/queue'));
check('Bungie-Icon-Cache und Platzhalter', main.includes("protocol.handle('d2icon'") && index.includes('d2icon:') && read('renderer/styles.css').includes('Bungie-Icon-Platzhalter'));
check('Bungie-Fehler-Mapper verdrahtet',
  main.includes("require('./bungie-errors')") &&
  main.includes('formatActionError(body)') &&
  main.includes('bungieUserMessage({ code, status: body.ErrorStatus, message })') &&
  inventory.includes('1642|no item slots') && inventory.includes('kein platz'));
check('Overlay-Vollbild verdrahtet',
  read('electron/config.js').includes('fullscreen: false') &&
  main.includes('cfg.fullscreen === true') && main.includes('display.bounds') &&
  index.includes('overlayFullscreen') && settings.includes('overlayFullscreen'));
check('Fokus-Guard nimmt Shell aus',
  main.includes('checkForegroundIsShell') &&
  main.includes('SHELL_FOCUS_CLASSES') &&
  main.includes('checkForegroundIsShell().then') &&
  main.includes('Windows-Shell im Vordergrund'));
check('Admin-Neustart verdrahtet',
  preload.includes('app:restartElevated') && preload.includes('app:elevation-hint') &&
  main.includes('PORTABLE_EXECUTABLE_FILE') && main.includes('-Verb RunAs') &&
  main.includes('elevationLaunchTarget') &&
  app.includes('onElevationHint') && settings.includes('focusRestartAdminBtn'));
check('Update-Check ohne Auto-Update',
  preload.includes('app:checkUpdate') &&
  main.includes('checkForUpdate(app.getVersion())') &&
  settings.includes('checkUpdateBtn') &&
  read('electron/update-check.js').includes('api.github.com/repos/FreakItOut/Destiny-2-Tool-by-FreakItOut/releases/latest') &&
  !read('electron/update-check.js').includes('createWriteStream'));
check('Budget für den ersten Inventar-Render', inventory.includes('__D2_FIRST_RENDER_MS__') && inventory.includes('__D2_RENDER_BUDGET_MS__'));
check('Web-Stub und Kategorie-Daten entfernt', !app.includes('const web = {') && !app.includes('APP_CATEGORY') && !app.includes('let categories ='));
check('Controller ohne Webview-Option', !read('renderer/js/controller.js').includes('getActiveWebview: () =>'));
check('Champion-Planer mit Artefakt und Swaps', tools.includes('renderChampionPlanner') && tools.includes('artifactBreakers') && tools.includes('championSwapSuggestions'));
check('Build-Lückenanalyse', tools.includes('renderBuildGap') && tools.includes('data-gap-target') && tools.includes('data-gap-loadout'));
check('Crafting-Materialplan', tools.includes('renderCraftingMaterialPlan') && tools.includes('Crafting-Materialplan'));
check('Händler-Beobachtung mit Preistrend', tools.includes('renderVendorWatchlist') && tools.includes('vendorPriceTrend') && tools.includes('d2tool.vendorPrices'));
check('Post-Game-Karte und Auto-Recap', tools.includes('renderPostGameCard') && tools.includes('d2tool.autoRecap') && tools.includes('data-session-auto'));
check('Snapshot-Diff mit Details', inventory.includes('addedItems') && inventory.includes('movedItems') && tools.includes('diff.addedItems'));
check('Aktive Such-Chips', inventory.includes('activeSearchTokens') && inventory.includes('data-search-remove'));
check('Loadout-Undo', inventory.includes('Loadout gelöscht') && inventory.includes('setUndo'));
check('Postfach-Alter und Kapazität', tools.includes('postmasterSeen') && tools.includes('Älteste zuerst'));
check('Aktionswarteschlange einzeln', tools.includes('data-queue-retry-index') && tools.includes('data-queue-remove-index'));
check('Token-Ablaufwarnung', tools.includes('expiryWarning') && tools.includes('läuft in'));
check('Badge-Legende barrierefrei', inventory.includes("setAttribute('aria-describedby', 'inventoryLegend')") && inventory.includes("setAttribute('role', 'note')"));
check('Config-Schema und Migration', config.includes('schemaVersion') && config.includes('migrateConfig') && config.includes('mergeKnown'));
check('Tresor-Virtualisierung', inventory.includes('content-visibility') && inventory.includes('function tileWindow'));
check('Panel-Fehlergrenze', tools.includes('inv-tool-error') && tools.includes('data-tools-recover'));
check('Branding zentralisiert', fs.existsSync(path.join(ROOT, 'branding.json')) && syncLe.includes('branding.json') && syncLe.includes('LE_BRAND'));
check('Release-Pipeline verdrahtet', pkg.scripts && pkg.scripts['release:all'] === 'node tools/release-all.js' && pkg.scripts.preflight === 'node tools/preflight.js' && pkg.scripts['baselines:update'] === 'node tools/visual-baselines.js');
check('Stream-Deck-Dashboard-Actions', /com\.freakitout\.d2tool\.champion/.test(manifest) && /com\.freakitout\.d2tool\.routine/.test(manifest) && /com\.freakitout\.d2tool\.cockpit/.test(manifest) && /com\.freakitout\.d2tool\.loadout\.slot/.test(manifest));
check('Stream-Deck-Status und Aktionen', streamdeck.includes('state.champion') && streamdeck.includes('loadoutsList') && streamdeck.includes('runRoutine') && streamdeck.includes('maybeSwitchProfile') && streamdeck.includes('/action/postmaster/collect-safe') && streamdeck.includes('/action/session-goal'));
check('Stream-Deck-API-Felder', main.includes('localApiChampionSummary') && main.includes('postmaster/collect-safe') && main.includes('champion,') && main.includes('sessionGoals'));
check('Stream-Deck-Modi im Renderer', app.includes("action === 'mode'") && app.includes("action === 'session-goal'") && app.includes("action === 'emergency'"));
check('Session-Ziel-Auto-Fortschritt', tools.includes('advanceAutoGoals') && tools.includes("auto: 'gm'") && tools.includes("auto: 'catalyst'"));
check('Netzwerk-Transfer-Jobs', main.includes('runTransferJob') && main.includes('transferJobView') && preload.includes('bungieJobs') && tools.includes('data-transfer-cancel') && tools.includes('data-transfer-retry') && main.includes('transferJobChain'));
check('Read-only blockt neue Schreibaktionen', main.includes("'postmaster/collect-safe'") && main.includes("'security/lock'") && main.includes("'session-goal'") && main.includes("'emergency'"));
const ui = read('renderer/js/ui.js');
check('Toast-Kategorie-Aktionen werden gerendert', ui.includes('resolvedActions') && ui.includes('data-toast-action'));
check('Benachrichtigungsregeln', main.includes('notificationAllowed') && config.includes('rules: []') && tools.includes('renderNotificationRulesCard') && tools.includes('data-notif-rule-add'));
check('Benachrichtigungsregeln zentral', (main.match(/function notificationAllowed\(/g) || []).length === 1 && main.includes('function notificationAllowed(category, message)'));
check('Overlay-Champion-HUD', app.includes('updateOverlayChampion') && index.includes('overlayChampion') && app.includes('championSummaryText'));
check('Post-Game-Overlay', app.includes('showPostGameOverlay') && index.includes('postGameOverlay') && index.includes('postGameWeek'));
check('Post-Game erkennt Wiederholungen', app.includes('liveActivityKey') && app.includes('previousKey !== liveActivityKey'));
check('Aufgeräumtes Overlay', config.includes('minimal: true') && index.includes('ovShowMinimal') && index.includes('overlayMoreBtn') && app.includes("classList.toggle('overlay-minimal'"));
check('Aufgeräumte Werkzeug-Übersicht', tools.includes("fold('Schnellzugriff'") && tools.includes('renderDataHealth() + renderSelfTestCard'));
check('Preflight trennt Editionen exakt', preflight.includes('IS_LE ? [PRODUCT') && preflight.includes('escapeRegex') && preflight.includes('-match $n'));
// Reflow vor dem Scroll-Restore: Ohne die Höhenmessung klemmt der
// Browser die Position nach innerHTML auf 0 (Inhalt noch nicht layoutet).
check('Scroll-Restore erzwingt Layout (Werkzeuge)', /void host\.scrollHeight;\s*\n\s*host\.scrollTop = previousScrollTop/.test(tools));
check('Scroll-Restore erzwingt Layout (Inventar)', /void body\.scrollHeight;\s*\n\s*body\.scrollTop = previousScrollTop/.test(inventory));
check('Scroll-Restore erzwingt Layout (Editor)', /void drawerBodyEl\.scrollHeight;\s*\n\s*drawerBodyEl\.scrollTop = scroll/.test(inventory));
check('Scroll-Ziel überlebt Folge-Renders (Werkzeuge)', tools.includes('pendingScrollTarget') && tools.includes('reusePending'));
check('Scroll-Ziel überlebt Folge-Renders (Inventar)', inventory.includes('inventoryPendingScroll') && inventory.includes('drawerPendingScroll'));
check('Offene Details überleben Render (kein Sprung)', tools.includes('captureOpenDetails') && tools.includes('restoreOpenDetails'));
check('Controller scrollt auch die Werkzeuge', controller.includes('#inventoryView:not(.hidden) .inventory-tools-tab:not(.hidden)') && controller.includes('.inventory-tools-tab'));
check('D-Pad-Tasten sind eindeutig beschriftet',
  ['D↑', 'D↓', 'D←', 'D→'].every((label) => controller.includes(`label: '${label}', alt: '${label}'`)) &&
  !controller.includes("label: 'D', alt: 'D'"));
check('Controller-Belegung ohne tote Web-Aktionen',
  !/\bsitePrev\s*:/.test(config) && !/\bsiteNext\s*:/.test(config) && !/\bunloadOthers\s*:/.test(config) &&
  !/\bpip\s*:\s*-1/.test(config));
check('Controller-Belegung filtert auf bekannte Aktionen',
  config.includes("const BINDING_KEYS = ['click', 'back', 'reload', 'precision', 'categoryPrev', 'categoryNext', 'settings', 'hide', 'notes', 'hud'];"));
check('Guide-Toggle hat reine Sicherheitsfunktion',
  controller.includes('export function guideToggleAllowed') &&
  controller.includes('GUIDE_MIN_HOLD_MS = 90') &&
  controller.includes('snapshot.guideAvailable') &&
  controller.includes('guideToggleAllowed({'));
{
  // View/Back (settings) und A (click) dürfen bei verstecktem Overlay
  // keine Aktionen auslösen – sonst holt api.showWindow() das Overlay
  // zurück und Klicks treffen unsichtbare UI.
  const padStart = app.indexOf('function handlePadAction(');
  const padGuard = app.indexOf("if (overlayState && overlayState.mode === 'overlay' && overlayState.visible === false) {", padStart);
  const padUpdate = app.indexOf('settings.updatePadAction', padStart);
  const padHide = app.indexOf("if (action === 'hide')", padStart);
  check('Verstecktes Overlay blockiert Controller-Aktionen',
    padStart >= 0 &&
    padUpdate > padStart && padUpdate < padGuard &&
    padGuard > padStart && (padHide < 0 || padGuard < padHide) &&
    app.includes('window.__d2PadAction = handlePadAction;'));
}
{
  // Nach win.blur() steht oft Explorer/Taskleiste vorn. Nur diese Shell-
  // Fenster (allowShell) werden beim Refocus übernommen, echte
  // App-Wechsel bleiben geschützt.
  const focusStart = main.indexOf('function focusGameWindow(');
  const scheduleStart = main.indexOf('function scheduleGameRefocus(', focusStart);
  const scheduleEnd = main.indexOf('let focusLostSince', scheduleStart);
  const focusBlock = focusStart >= 0 && scheduleStart > focusStart ? main.slice(focusStart, scheduleStart) : '';
  const scheduleBlock = scheduleStart >= 0 && scheduleEnd > scheduleStart ? main.slice(scheduleStart, scheduleEnd) : '';
  check('Fokus-Rückgabe erlaubt Shell/Taskleiste',
    focusBlock.includes('options.allowShell') &&
    focusBlock.includes('[void][D2Focus]::GetClassName') &&
    focusBlock.includes("$shellNames = @('explorer'") &&
    focusBlock.includes("'Shell_TrayWnd'") &&
    focusBlock.includes('$allowShell') &&
    focusBlock.includes('[Console]::Out.WriteLine("$fgName|$fgClass")') &&
    focusBlock.includes('anderes Programm im Vordergrund') &&
    main.includes('GetClassName(IntPtr hWnd') &&
    scheduleBlock.includes('{ allowShell: true }') &&
    scheduleBlock.includes('2200'));
}
check('Controller scrollt neue Panels und Dashboard',
  ['.inv-dw-sheet-body', '.inv-dw-body', '.champion-audit', '.loadout-queue-panel', '.inventory-outbox-panel', '.hud-editor', '#dashboardPanel']
    .every((selector) => controller.includes(selector)));
check('Trigger-Aktionen nur bei steigender Flanke',
  controller.includes('triggerLeftHeld = updateTrigger(') &&
  controller.includes('triggerRightHeld = updateTrigger(') &&
  controller.includes('active && !wasHeld'));
check('Smoke-Combo läuft über die XInput-Bridge',
  main.includes('smokeGamepadMuted') &&
  main.includes('window.__smokeSend') &&
  main.includes('send([10, 11])') &&
  !main.includes('navigator.getGamepads'));
// content-visibility mit falscher Platzhalterhöhe ließ Karten beim
// Scrollen/Rendern zwischen 120px und echter Höhe springen.
const dashboardCss = read('renderer/dashboard.css');
const toolsCss = read('renderer/tools.css');
const styles = read('renderer/styles.css');
check('Werkzeugkarten ohne Lazy-Paint-Höhensprung', dashboardCss.includes('content-visibility: visible') && !/\.inv-tool-card\s*\{\s*content-visibility:\s*auto/.test(dashboardCss));
check('Scroll-Restore statt Browser-Anchoring', /overflow-anchor:\s*none/.test(styles));
check('Kein Lazy-Paint mit falschen Höhen', !/content-visibility:\s*auto/.test(dashboardCss + toolsCss + styles));
check('Sticky-Navigation ohne Backdrop-Blur', !/\.inv-tools-nav\s*\{[^}]*backdrop-filter\s*:/s.test(toolsCss));
const dashboardJs = read('renderer/js/dashboard.js');
const analyticsJs = read('renderer/js/dashboard-analytics.js');
check('Dashboard hat Aktivitäts-Analyse',
  dashboardJs.includes('dashAnalyticsBody') && dashboardJs.includes('buildActivityAnalytics') &&
  analyticsJs.includes('buildActivityAnalytics') && index.includes('dashboard-analytics.js') && index.includes('dashAnalytics'));
check('Dashboard hat Fokusmodus',
  dashboardJs.includes('dashboardFocus') && index.includes('data-dash-action="focus"') && index.includes('data-dash-focus="hide"'));
check('Einstellungen haben Einfach/Erweitert',
  index.includes('settingsAdvancedBtn') && settings.includes('settings-simple') && index.includes('data-settings-advanced'));
check('Loadout-Warteschlange und Konflikte',
  inventory.includes('queueLoadout') && inventory.includes('loadoutConflicts') && inventory.includes('data-loadout-queue'));
check('Controller erreicht Titelleiste und Toolbar im Inventar',
  controller.includes('Inventar und Dashboard bewusst NICHT') && !controller.includes("'#inventoryView:not(.hidden)'"));
// Controller-Klick: Eingabesperre nur bei sichtbarem Test-Fenster,
// Capture-Cleanup beim Schließen und Zielauflösung mit Fallbacks.
check('Controller-Test blockiert nur sichtbar',
  app.includes('#controllerTestModal') &&
  app.includes('getBoundingClientRect') &&
  app.includes('offsetParent === null') &&
  app.includes("qs('#settingsModal')"));
// A/B müssen das sichtbare Test-Fenster wieder schließen können, sonst
// schluckt die Eingabesperre jede Taste. Die Tastenindizes kommen aus
// der Belegung (Standard: Klick 0, Zurück 1).
const blockedBranchStart = controller.indexOf('if (isInputBlocked && isInputBlocked()) {');
const blockedBranchEnd = controller.indexOf('const just = pressed.map', blockedBranchStart);
const blockedBranch = blockedBranchStart >= 0 && blockedBranchEnd > blockedBranchStart
  ? controller.slice(blockedBranchStart, blockedBranchEnd)
  : '';
check('Controller-Test lässt sich mit A/B schließen',
  blockedBranch.includes('cfg.gamepad.bindings') &&
  blockedBranch.includes('blockedJust') &&
  blockedBranch.includes('closeClick') &&
  blockedBranch.includes('closeBack') &&
  blockedBranch.includes("onAction('close-modal')") &&
  blockedBranch.includes('previous = pressed') &&
  blockedBranch.includes('hideCursor()'));
check('Einstellungen schließen Test-Modal und Aufnahme',
  settings.includes('function hideControllerTest') &&
  settings.includes('hideControllerTest()') &&
  settings.includes('controller.stopCapture') &&
  settings.includes('recordingCombo = false'));
check('Combo-Aufnahme hat Sicherheits-Timeout',
  controller.includes('CAPTURE_TIMEOUT_MS = 6000') &&
  controller.includes('endCapture(\'timeout\')') &&
  controller.includes('Sicherheits-Timeout'));
check('Klick-Zielauflösung mit Fokus- und Snap-Fallback',
  controller.includes('export function pickClickableTarget') &&
  controller.includes('export function isClickableTarget') &&
  controller.includes('document.activeElement') &&
  controller.includes('nearestSnapTarget(cursorX, cursorY)') &&
  controller.includes("[d2] Klick ohne Ziel") &&
  controller.includes("onAction('click', { target })"));
check('Klick meldet Ziel an „Letzte Aktion“',
  app.includes('payload.target') &&
  app.includes("action === 'click'"));
check('SBOM-Werkzeug vorhanden', fs.existsSync(path.join(ROOT, 'tools', 'make-sbom.js')));
check('Destiny-2-Beenden vollständig entfernt', !/quitGame|game:quit|overlayQuitGameBtn/.test(app + index + main + preload + config + settings));
check('Händler-Verfügbarkeit erklärt', tools.includes('dim-vendors-hint') && tools.includes('Xûr erscheint Freitag bis Dienstag'));
check('Inventar nutzt Fenster-/Chunk-Rendering', inventory.includes('chunkedLists') && inventory.includes('content-visibility: auto') && inventory.includes('data-inv-chunk'));
check('README nennt neue Features', readme.includes('Command Palette') && readme.includes('Auto-Checkliste') && readme.includes('Multi-Build-Ziele'));

// 1.20.0: „Was ist neu?“, Fremd-Fokus-Auto-Hide, Auto-Abgleich, Update-Hinweis
check('Was ist neu: Config-Schlüssel und Normalisierung',
  config.includes("lastSeenVersion: ''") &&
  config.includes('merged.behavior.lastSeenVersion = String(merged.behavior.lastSeenVersion'));
check('Was ist neu: Startvergleich und Changelog-Öffnung',
  app.includes('maybeShowWhatsNewOnStartup') &&
  app.includes('api.getAppInfo()') &&
  app.includes("cfg.behavior && cfg.behavior.lastSeenVersion") &&
  app.includes("setConfig({ behavior: { lastSeenVersion: current } })") &&
  app.includes('openChangelog()') &&
  app.includes('info.automation === true') &&
  main.includes('automation: SMOKE || SCREENSHOT'));
check('Auto-Hide bei Fremd-Fokus: Config und Einstellungen',
  config.includes('hideOnForeignFocus: false') &&
  config.includes('merged.overlay.hideOnForeignFocus = merged.overlay.hideOnForeignFocus === true') &&
  index.includes('overlayHideOnForeignFocus') &&
  index.includes('Overlay ausblenden, wenn ein anderes Programm im Vordergrund ist') &&
  index.includes('Kehrt zurück, sobald Destiny 2 wieder aktiv ist.') &&
  settings.includes('overlayHideOnForeignFocus') &&
  settings.includes("setConfig({ overlay: { hideOnForeignFocus:"));
check('Auto-Hide: Erkennung, Cache und Wiederherstellung',
  main.includes('function checkForegroundInfo()') &&
  main.includes('FOREGROUND_CACHE_MS = 2000') &&
  main.includes('isForeign: !isOwn && !isDestiny') &&
  main.includes('function autoHideOverlayOnForeignFocus(') &&
  main.includes('function restoreAutoHiddenOverlay(') &&
  main.includes('if (overlayVisible && info.isForeign)') &&
  main.includes('if (overlayAutoHidden && info.isDestiny)') &&
  main.includes('overlayAutoHidden = false;') &&
  main.includes('autoHidden: overlayAutoHidden') &&
  main.includes('restoreAutoHiddenOverlay(\'option-aus\')'));
check('Auto-Hide: kein Konflikt mit Fokus-Guard',
  main.includes('if (!overlayFocusAllowed()) {') &&
  main.includes("return Boolean(win) && !win.isDestroyed() && mode === 'overlay' && overlayVisible && !clickThrough;") &&
  main.indexOf('autoHideOverlayOnForeignFocus(info)') < main.indexOf('logInfo(\'Fokus: Overlay hat Fokus verloren, hole ihn zurück\'') &&
  main.includes('const shouldWatch = overlayVisible || overlayAutoHidden;'));
check('Auto-Abgleich: Config-Schlüssel und Clamp',
  config.includes('autoRefreshSeconds: 0') &&
  config.includes('Math.max(30, Math.min(600, autoRefreshSeconds))') &&
  index.includes('inventoryAutoRefresh') &&
  index.includes('Automatisch aktualisieren') &&
  settings.includes('inventoryAutoRefresh') &&
  settings.includes("setConfig({ inventory: { autoRefreshSeconds:"));
check('Auto-Abgleich: Timer-Gate, Pause und Schutz',
  app.includes('function autoRefreshIntervalSeconds(') &&
  app.includes('MIN_AUTO_REFRESH_SECONDS = 30') &&
  app.includes('function shouldAutoRefresh(state)') &&
  app.includes('state.online === false') &&
  app.includes('state.overlayHidden') &&
  app.includes('busy: autoRefreshBusy') &&
  app.includes('overlayState.mode === \'overlay\' && overlayState.visible === true') &&
  app.includes('overlayState.mode === \'overlay\' && overlayState.visible === false') &&
  app.includes('gameRunning: gameRunningNow') &&
  app.includes('inventoryInstance.autoRefresh()') &&
  app.includes('api.onOverlayState') &&
  inventory.includes('autoRefresh: () => refresh(true, { auto: true })') &&
  inventory.includes('if (auto && !data) return;') &&
  inventory.includes('if (loading) return;') &&
  inventory.includes('const auto = Boolean(options && options.auto)') &&
  inventory.includes('if (!auto) {') &&
  inventory.includes('previousPostmasterIds') &&
  inventory.includes('neue Poststellen-Items'));
check('Update-Hinweis: Start-Check-Gating und Event',
  config.includes('updateCheckOnStart: true') &&
  config.includes('merged.behavior.updateCheckOnStart = merged.behavior.updateCheckOnStart !== false') &&
  read('electron/update-check.js').includes('function shouldRunStartupUpdateCheck(') &&
  read('electron/update-check.js').includes('function startupUpdatePayload(') &&
  read('electron/update-check.js').includes('function isAutomatedRun(') &&
  main.includes('function maybeCheckUpdateOnStartup()') &&
  main.includes("send('app:update-available', payload)") &&
  main.includes('automated: SMOKE || SCREENSHOT') &&
  preload.includes("onUpdateAvailable: (callback) => subscribe('app:update-available', callback)") &&
  !main.includes('autoUpdater') &&
  !read('electron/update-check.js').includes('createWriteStream'));
check('Update-Hinweis: Toast und Einstellungen',
  app.includes("api.onUpdateAvailable(") &&
  app.includes("label: 'Was ist neu?'") &&
  app.includes("label: 'Release öffnen'") &&
  app.includes("toast(`Neue Version ${payload.latest} verfügbar.`") &&
  settings.includes('whatsNewUpdateBtn') &&
  settings.includes('syncUpdateUi') &&
  settings.includes('updateCheckOnStart') &&
  settings.includes("openChangelog()") &&
  index.includes('whatsNewUpdateBtn') &&
  index.includes('updateCheckOnStart') &&
  index.includes('Beim Start nach Updates suchen'));

// 1.20.0 Teil 2: Fortschritt/Abbrechen, Verlauf, Aufräumen, Controller-Hilfe
const uiSource = read('renderer/js/ui.js');
const diffSource = read('renderer/js/inventory-diff.js');
const changelogSource = read('renderer/js/changelog.js');
const onboardingSource = read('renderer/js/onboarding.js');
const portableSource = read('electron/portable-import.js');
const controllerHelp = read('renderer/js/controller-help.js');
const palette = read('renderer/js/palette.js');
check('Fortschritts-UI wiederverwendbar exportiert',
  uiSource.includes('export function openProgressDialog(') &&
  uiSource.includes('data-progress-cancel') &&
  uiSource.includes('data-progress-count') &&
  uiSource.includes('role="progressbar"') &&
  uiSource.includes('aria-live="polite"'));
check('Fortschritt in Poststelle, Batch und Loadout-Queue',
  inventory.includes('openProgressDialog({') &&
  inventory.includes("title: 'Poststelle einsammeln'") &&
  inventory.includes("title: 'Loadout-Warteschlange'") &&
  inventory.includes('Poststelle — ${done}/${list.length} eingesammelt${cancelled ? \' (abgebrochen)\' : \'\'}') &&
  inventory.includes('pullPostmasterRunning') &&
  inventory.includes('lockPullButtons(true)') &&
  inventory.includes('lockPullButtons(false)') &&
  inventory.includes('bulkDelay(350)') &&
  inventory.includes('runTransferBatch(moves, options = {})') &&
  inventory.includes("title: 'Duplikate → Tresor'") &&
  inventory.includes('${cancelled ? \' (abgebrochen)\' : \'\'}') &&
  inventory.includes('return { okCount, failed, cancelled };') &&
  inventory.includes("activeProgressDialog.requestCancel()") &&
  inventory.includes('onCancel: () => {') &&
  inventory.includes('loadoutQueuePaused = true;'));
check('Verlauf: Undo-Stack und Aufzeichnung einmalig',
  inventory.includes('const actionHistory = []') &&
  inventory.includes('ACTION_HISTORY_LIMIT = 25') &&
  inventory.includes('function recordHistory(') &&
  inventory.includes('function undoHistoryEntry(') &&
  inventory.includes('async function undoAllHistory()') &&
  inventory.includes('{ undoable: false, record: false }') &&
  inventory.includes('undoHistoryEntry(historyEntry)') &&
  inventory.includes('historyEntry = (options.record !== false') &&
  inventory.includes("kind: 'transfer'") &&
  inventory.includes("kind: 'equip'") &&
  inventory.includes("direction: toVault ? '→ Tresor' : '→ Charakter'") &&
  inventory.includes('runTransferBatch(failed, { title })'));
check('Verlauf: UI, Zähler und Modal',
  index.includes('inventoryHistoryBtn') &&
  index.includes('inventoryHistoryCount') &&
  inventory.includes('function openHistoryModal()') &&
  inventory.includes('Alle rückgängig') &&
  inventory.includes('Rückgängig gemacht') &&
  inventory.includes('data-history-undo') &&
  inventory.includes('data-history-undo-all') &&
  inventory.includes('updateHistoryUi()'));
check('Aufräumen: Modal, Regeln und Batch-Anbindung',
  index.includes('inventoryCleanupBtn') &&
  inventory.includes('function openCleanupModal()') &&
  inventory.includes('cleanupCandidatesFor(characterId, rules)') &&
  inventory.includes("data-cleanup-rule=\"godroll\"") &&
  inventory.includes("data-cleanup-rule=\"champions\"") &&
  inventory.includes("data-cleanup-rule=\"notes\"") &&
  inventory.includes('data-cleanup-min-power') &&
  inventory.includes('cleanupHasAnyNotes()') &&
  inventory.includes('championTypes(item).length > 0') &&
  inventory.includes('item.godRoll') &&
  inventory.includes('data-cleanup-confirm') &&
  inventory.includes('Items → Tresor') &&
  inventory.includes("runTransferBatch(moves, { title: 'Beutetasche aufräumen' })") &&
  inventory.includes('Keine Kandidaten'));
check('Controller-Hilfe: dynamisch aus Bindings',
  fs.existsSync(path.join(ROOT, 'renderer', 'js', 'controller-help.js')) &&
  controllerHelp.includes('export function openControllerHelp(') &&
  controllerHelp.includes('config.gamepad') &&
  controllerHelp.includes('bindings[key]') &&
  controllerHelp.includes('Guide') &&
  controllerHelp.includes('Overlay umschalten') &&
  controllerHelp.includes('Einstellungen öffnen') &&
  controllerHelp.includes('combo') &&
  controllerHelp.includes('nur bei sichtbarem Overlay') &&
  app.includes("openControllerHelp(() => cfg)") &&
  app.includes("label: 'Controller-Hilfe'") &&
  palette.includes('Controller-Hilfe') &&
  index.includes('overlayControllerHelpBtn') &&
  app.includes("qs('#overlayControllerHelpBtn')"));
check('Verdecktes Overlay: gedrosselter Hinweis-IPC',
  app.includes('__d2HiddenOverlayHintAt') &&
  app.includes('>= 60000') &&
  app.includes('action !== \'hide\'') &&
  app.includes("typeof api.notifyMessage === 'function'") &&
  app.includes('Overlay ist ausgeblendet – Guide-Taste drücken, um es zu öffnen.') &&
  app.includes('Overlay is hidden – press the Guide button to open it.') &&
  preload.includes('notifyMessage') &&
  main.includes("ipcMain.handle('notify:message'") &&
  main.includes('if (SMOKE || SCREENSHOT) return { ok: true, skipped: true };'));

// 1.21.0 Teil 1: Aufräum-Schutz, Verlaufsgruppen, Aufräum-Hinweis, Auto-Diff
check('Aufräumen: Favoriten und Loadouts geschützt',
  inventory.includes('function cleanupLoadoutProtection()') &&
  inventory.includes('cleanupProtectedByLoadout(item, loadoutProtection)') &&
  inventory.includes('rules.keepFavorites !== false && isFav(item)') &&
  inventory.includes('rules.keepLoadouts !== false && cleanupProtectedByLoadout') &&
  inventory.includes("data-cleanup-rule=\"favorites\" checked") &&
  inventory.includes("data-cleanup-rule=\"loadouts\" checked") &&
  inventory.includes('Favoriten behalten') &&
  inventory.includes('In Loadouts verwendete Items behalten') &&
  inventory.includes('keepFavorites: true') &&
  inventory.includes('keepLoadouts: true'));
check('Verlauf: Gruppen mit Einzel- und Gruppen-Undo',
  inventory.includes('function createHistoryGroup(') &&
  inventory.includes('function historyGroupStatus(') &&
  inventory.includes('function undoHistoryGroup(') &&
  inventory.includes('batchGroup = createHistoryGroup(') &&
  inventory.includes("kind: 'batch'") &&
  inventory.includes('data-history-group-undo') &&
  inventory.includes('data-history-toggle') &&
  inventory.includes('data-history-entries') &&
  inventory.includes('Gruppe rückgängig') &&
  inventory.includes('Teilweise') &&
  inventory.includes('const ACTION_HISTORY_LIMIT = 25') &&
  inventory.includes('actionHistory.filter((group) => historyGroupOpenCount(group) > 0)') &&
  inventory.includes('groups: () => actionHistory.map'));
check('Aufräum-Hinweis: System-Toast und In-App-Aktion öffnen Modal',
  main.includes("showSystemNotification('Aufräum-Vorschlag', 'Der wöchentliche Aufräum-Lauf ist fällig.', false, 'cleanup')") &&
  main.includes("if (action === 'cleanup')") &&
  main.includes("send('app:openInventoryCleanup'") &&
  preload.includes("onOpenInventoryCleanup: (callback) => subscribe('app:openInventoryCleanup', callback)") &&
  app.includes('api.onOpenInventoryCleanup') &&
  app.includes('function openCleanupFromNotice()') &&
  app.includes("label: 'Aufräumen'") &&
  inventory.includes('function openCleanup()') &&
  inventory.includes('if (detail.cleanup)') &&
  inventory.includes('openCleanup,'));
check('Auto-Abgleich: reiner Diff, Datenstatus und Benachrichtigungs-Historie',
  diffSource.includes('export function diffInventorySnapshots(') &&
  diffSource.includes('export function autoRefreshSummaryText(') &&
  diffSource.includes('export function autoRefreshHasChanges(') &&
  diffSource.includes('Letzter Auto-Abgleich:') &&
  diffSource.includes('keine Änderungen') &&
  inventory.includes('diffInventorySnapshots(previousSnapshot, data)') &&
  inventory.includes('autoRefreshSummaryText') &&
  inventory.includes('addNotificationHistory') &&
  inventory.includes('data-auto-refresh-summary') &&
  inventory.includes("localStorage.setItem('d2inv.lastAutoRefresh'") &&
  uiSource.includes('export function addNotificationHistory(') &&
  app.includes('syncAutoRefreshStatusUi') &&
  app.includes('data-auto-refresh-row') &&
  app.includes('Letzter Auto-Abgleich') &&
  app.includes('autoRefreshSummaryText'));

// 1.21.0 Teil 2: Gemeinsames Modal-Verhalten und Portable-Datenübernahme
check('Modals: gemeinsamer Stack, Fokusfang, ESC und ARIA',
  uiSource.includes('export function wireModalA11y(') &&
  uiSource.includes('export function closeTopModalFromUi()') &&
  uiSource.includes('export function hasOpenModal()') &&
  uiSource.includes('function onGlobalModalKeydown(') &&
  uiSource.includes("key === 'Escape'") &&
  uiSource.includes('event.isComposing') &&
  uiSource.includes("key === 'Tab'") &&
  uiSource.includes('previousFocus') &&
  uiSource.includes('aria-modal') &&
  uiSource.includes('export function confirmDialog(') &&
  uiSource.includes('onEscape: requestCancel'));
check('Modals: Module nutzen Schließfunktionen und ARIA',
  changelogSource.includes('export function closeChangelog()') &&
  changelogSource.includes("modalOpen(modal, {") &&
  changelogSource.includes('onEscape: closeChangelog') &&
  changelogSource.includes('aria-modal') &&
  changelogSource.includes('aria-labelledby') &&
  onboardingSource.includes('modalOpen(current, { onEscape: close') &&
  onboardingSource.includes('modalClose(modal)') &&
  onboardingSource.includes('aria-labelledby') &&
  controllerHelp.includes('modalOpen(modal, { onEscape: closeControllerHelp })') &&
  settings.includes("modalOpen(modal, { onEscape: close })") &&
  settings.includes('modalOpen(testModal, { onEscape: hideControllerTest })') &&
  settings.includes('modalClose(testModal)') &&
  inventory.includes('modalOpen(modal, { onEscape: closeHistoryModal })') &&
  inventory.includes('modalOpen(modal, { onEscape: closeCleanupModal })') &&
  inventory.includes('skipAria: true') &&
  inventory.includes('openClass: \'open\'') &&
  inventory.includes('modalOpen(backdrop, {'));
check('Modals: Controller-B kennt alle Modals',
  app.includes('closeTopModalFromUi') &&
  app.includes('hasOpenModal') &&
  app.includes('window.__d2CloseTopModal = closeTopModal;') &&
  app.includes('const progressModal = qs(\'.inv-progress-modal:not(.hidden)\')') &&
  app.includes('const changelog = qs(\'#changelogModal\')') &&
  app.includes('closeChangelog();') &&
  app.includes('const onboardingModal = qs(\'#onboardingModal\')') &&
  app.includes('const controllerHelp = qs(\'#controllerHelpModal\')'));
check('Portable-Import: Helfer, IPC, Relaunch und Settings-UI',
  portableSource.includes('function resolvePortableSource(') &&
  portableSource.includes('function importPortableData(') &&
  portableSource.includes("config.json.before-portable-import") &&
  portableSource.includes("'backups'") &&
  !portableSource.includes("'cache'") &&
  !portableSource.includes("'logs'") &&
  main.includes("require('./portable-import')") &&
  main.includes('function importPortableDataFromRenderer(') &&
  main.includes("ipcMain.handle('app:importPortableData'") &&
  main.includes("properties: ['openDirectory']") &&
  main.includes('const restart = payload.restart !== false;') &&
  main.includes('restart: input.restart !== false') &&
  main.includes('app.relaunch()') &&
  main.includes('app.exit(0)') &&
  main.includes('createBackup: () => createConfigBackup()') &&
  preload.includes("appImportPortableData: (payload) => ipcRenderer.invoke('app:importPortableData', payload || {})") &&
  index.includes('portableImportBtn') &&
  index.includes('Daten aus portablem Ordner übernehmen…') &&
  index.includes('Nur beim Wechsel von der portablen auf die Installationsversion nötig. Übernimmt Konfiguration, Loadouts und Anmeldung; die bestehende Konfiguration wird vorher gesichert. Danach startet die App neu. Anmeldung gilt nur für denselben Windows-Benutzer auf diesem PC.') &&
  settings.includes('portableImportBtn') &&
  settings.includes('api.appImportPortableData({})') &&
  settings.includes('confirmDialog({') &&
  settings.includes('Daten übernommen. Die App startet neu') &&
  read('renderer/js/i18n-en.js').includes('Daten aus portablem Ordner übernehmen…'));

if (failures) {
  console.error(`\n${failures} von ${checks} Prüfungen fehlgeschlagen.`);
  process.exit(1);
}
console.log(`App-Feature-Test OK: ${checks} Prüfungen.`);
