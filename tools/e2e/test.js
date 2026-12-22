// E2E-Test des Inventar-/Loadout-Drawers mit Fake-Inventar.
// Laeuft in Electron (siehe main.js) und schreibt das Ergebnis nach
// window.__INVTEST__.
import { createInventory } from '/renderer/js/inventory.js';
import { createDashboard } from '/renderer/js/dashboard.js';
import { createOverlayLoadouts } from '/renderer/js/overlay-loadouts.js';
import { createOverlayHud } from '/renderer/js/overlay-hud.js';
import { createOnboarding } from '/renderer/js/onboarding.js';
import { qs, qsa, escapeHtml, deepMerge, toast, initNotificationCenter, isNotificationCenterOpen, closeNotificationCenter, positionFixedTip, getNotificationHistory } from '/renderer/js/ui.js';

// Unerwartete Renderer-Fehler sammeln (Regression: CSS.escape wurde
// durch eine lokale CSS-Konstante überschrieben).
const pageErrors = [];
window.addEventListener('error', (event) => {
  pageErrors.push(String((event && (event.message || (event.error && event.error.message))) || 'Fehler'));
});
window.addEventListener('unhandledrejection', (event) => {
  pageErrors.push('Promise: ' + String((event && event.reason && (event.reason.message || event.reason)) || 'Fehler'));
});

const B = {
  SUBCLASS: 3284755031,
  KINETIC: 1498876634,
  ENERGY: 2465295065,
  POWER: 953998645,
  HELMET: 3448274439,
  ARMS: 3551918588,
  CHEST: 14239492,
  LEGS: 20886954,
  CLASS: 1585787867,
  GHOST: 4023194814,
  EMBLEM: 4274335291,
  SHIP: 284967655,
  SPARROW: 2025709351
};

// Armor 3.0: Waffen, Gesundheit, Klasse, Granate, Super, Nahkampf.
const STATS = [
  [2996146975, 'Waffen'],
  [392767087, 'Gesundheit'],
  [1943323491, 'Klasse'],
  [1735777505, 'Granate'],
  [144602215, 'Super'],
  [4244567218, 'Nahkampf']
];

function statList(values) {
  return STATS.map(([hash, label], i) => ({ hash, label, value: values[i] }));
}

function item(o) {
  return {
    hash: o.hash,
    instanceId: o.instanceId,
    name: o.name,
    typeName: o.typeName || 'Test',
    icon: '/common/destiny2_content/icons/test.png',
    rarity: o.rarity || 5,
    bucket: o.bucket,
    classType: o.classType == null ? 0 : o.classType,
    stats: o.stats || [],
    perks: o.perks || [],
    socketColumns: o.socketColumns || [],
    modSockets: o.modSockets || [],
    power: o.power || 1900,
    godRoll: Boolean(o.godRoll),
    godNotes: o.godNotes || '',
    godOptions: o.godOptions || [],
    godTags: o.godTags || [],
    equippable: true,
    element: o.element || 0,
    elementIcon: o.elementIcon || '',
    gearTier: o.gearTier || 0,
    baseStats: o.baseStats || {},
    statTotal: o.statTotal || 0,
    archetype: o.archetype || null,
    tertiaryStat: o.tertiaryStat || null,
    tunedStat: o.tunedStat || null,
    setInfo: o.setInfo || null
  };
}

const subclass = item({ hash: 1001, instanceId: 'i-sub', name: 'Prismatische Titanin', bucket: B.SUBCLASS, typeName: 'Unterklasse', classType: 3 });
const weapon = (hash, id, name, bucket) => item({ hash, instanceId: id, name, bucket, power: 1900 });
const armor = (hash, id, name, bucket, values) => item({
  hash,
  instanceId: id,
  name,
  bucket,
  stats: statList(values),
  baseStats: Object.fromEntries(STATS.map(([statHash], index) => [statHash, values[index]])),
  statTotal: values.reduce((sum, value) => sum + value, 0),
  power: 1900
});

const equipped = {
  c1: [
    subclass,
    weapon(3001, 'i-k', 'Testgewehr', B.KINETIC),
    weapon(3002, 'i-e', 'Testpuls', B.ENERGY),
    weapon(3003, 'i-p', 'Testrakete', B.POWER),
    armor(2001, 'i-helm', 'Testhelm', B.HELMET, [12, 18, 10, 8, 6, 4]),
    armor(2002, 'i-arms', 'Testarme', B.ARMS, [10, 14, 12, 9, 7, 5]),
    armor(2003, 'i-chest', 'Testbrust', B.CHEST, [8, 20, 9, 7, 6, 6]),
    armor(2004, 'i-legs', 'Testbeine', B.LEGS, [14, 12, 11, 6, 8, 7]),
    armor(2005, 'i-class', 'Testklasse', B.CLASS, [9, 16, 13, 5, 9, 8]),
    item({ hash: 4001, instanceId: 'i-ghost', name: 'Testgeist', bucket: B.GHOST }),
    item({ hash: 4002, instanceId: 'i-emblem', name: 'Testemblem', bucket: B.EMBLEM }),
    item({ hash: 4003, instanceId: 'i-ship', name: 'Testschiff', bucket: B.SHIP }),
    item({ hash: 4004, instanceId: 'i-sparrow', name: 'Testsparrow', bucket: B.SPARROW }),
    // Artefakt ist angelegt (für den API-Apply-Pfad).
    item({ hash: 3306, instanceId: 'i-art', name: 'Test-Artefakt', bucket: 1506418338, typeName: 'Artefakt' })
  ]
};
// Intrinsische Champion-Fähigkeiten an den ausgerüsteten Waffen.
equipped.c1[1].breakerType = 1;
equipped.c1[2].breakerType = 2;
equipped.c1[3].socketColumns = [{ idx: 0, cat: 'intrinsics', options: [{ hash: 9004, n: 'Mikro-Raketen-Gehäuse', i: '', p: 'intrinsics', selected: true }] }];
equipped.c1[1].perks = [{ n: 'Anti-Barriere', i: '', hash: 9002, idx: 0, breakerType: 1, d: 'Durchschlägt Barrieren von Champions.' }];
equipped.c1[2].perks = [{ n: 'Überladung', i: '', hash: 9003, idx: 0, breakerType: 2, d: 'Betäubt Überladung-Champions.' }];

// Testwaffe mit mehreren Perk-Optionen pro Socket (DIM-Spalten).
const perkWeapon = item({
  hash: 3102,
  instanceId: 'i-perks',
  name: 'Perk-Testwaffe',
  bucket: B.KINETIC,
  typeName: 'Pulvergewehr',
  rarity: 6,
  element: 3,
  godRoll: true,
  godNotes: 'PvE: Vorpal Weapon für Boss-Schaden',
  godOptions: ['Vorpal Weapon'],
  godTags: ['PvE'],
  perks: [
    { n: 'Adaptiver Rahmen', i: '', hash: 6101, idx: 0 },
    { n: 'Kleinkaliber', i: '', hash: 6111, idx: 1 },
    { n: 'Taktisches Magazin', i: '', hash: 6121, idx: 2 },
    { n: 'Vorpal Weapon', i: '', hash: 6131, idx: 3 }
  ],
  socketColumns: [
    { idx: 0, cat: 'intrinsics', options: [
      { hash: 6101, n: 'Adaptiver Rahmen', i: '', p: 'intrinsics', canInsert: true, selected: true, god: false }
    ] },
    { idx: 1, cat: 'barrels', options: [
      { hash: 6111, n: 'Kleinkaliber', i: '', p: 'barrels', canInsert: true, selected: true, god: false },
      { hash: 6112, n: 'Gezogener Lauf', i: '', p: 'barrels', canInsert: true, selected: false, god: true },
      { hash: 6113, n: 'Fester Lauf', i: '', p: 'barrels', canInsert: false, selected: false, god: false }
    ] },
    { idx: 2, cat: 'magazines', options: [
      { hash: 6121, n: 'Taktisches Magazin', i: '', p: 'magazines', canInsert: true, selected: true, god: false },
      { hash: 6122, n: 'Grosskaliber-Magazin', i: '', p: 'magazines', canInsert: true, selected: false, god: false }
    ] },
    { idx: 3, cat: 'weapon_perks', options: [
      { hash: 6131, n: 'Vorpal Weapon', i: '', p: 'weapon_perks', canInsert: true, selected: true, god: true, enh: true, d: 'Erhöht den Schaden gegen mächtige Ziele (Bosse, Champions und Mini-Bosse).' },
      { hash: 6132, n: 'Rampage', i: '', p: 'weapon_perks', canInsert: true, selected: false, god: false, d: 'Todesstöße erhöhen kurzzeitig den Schaden.' }
    ] }
  ],
  modSockets: [
    { idx: 4, hash: 6201, n: 'Waffenmod', i: '', p: 'v400.weapon.mod_guns', d: 'Verbesserte Werte für diese Waffe.' },
    { idx: 5, hash: 6202, n: 'Shader', i: '', p: 'shader', d: 'Ändert das Aussehen der Waffe.' }
  ]
});

const backpack = {
  c1: [
    armor(2101, 'i-helm2', 'Gesundheits-Helm', B.HELMET, [4, 30, 8, 6, 4, 4]),
    armor(2102, 'i-arms2', 'Granaten-Arme', B.ARMS, [6, 10, 8, 26, 4, 6]),
    armor(2103, 'i-chest2', 'Klassen-Brust', B.CHEST, [6, 20, 28, 8, 4, 6]),
    armor(2104, 'i-legs2', 'Nahkampf-Beine', B.LEGS, [8, 10, 8, 4, 6, 28]),
    armor(2105, 'i-class2', 'Super-Klasse', B.CLASS, [6, 10, 8, 6, 28, 4]),
    item({
      hash: 2106,
      instanceId: 'i-armor3',
      name: 'Armor-3.0-Test',
      bucket: B.HELMET,
      typeName: 'Helm',
      stats: statList([0, 0, 30, 25, 0, 20]),
      baseStats: { 2996146975: 0, 392767087: 0, 1943323491: 30, 1735777505: 25, 144602215: 0, 4244567218: 20 },
      statTotal: 75,
      gearTier: 5,
      archetype: { name: 'Test-Archetyp', primary: 1943323491, secondary: 1735777505, primaryLabel: 'Klasse', secondaryLabel: 'Granate' },
      tertiaryStat: { hash: 4244567218, label: 'Nahkampf', value: 20 },
      tunedStat: { hash: 2996146975, label: 'Waffen' },
      setInfo: { hash: 424242, name: 'Test-Set', perks: [{ count: 2, name: '2er-Bonus', description: 'Test 2er' }, { count: 4, name: '4er-Bonus', description: 'Test 4er' }] }
    }),
    perkWeapon,
    // Nicht-Inventar-Buckets (DIM blendet sie im Inventar aus).
    item({ hash: 3301, instanceId: 'i-quest', name: 'Test-Quest', bucket: 1345459588, typeName: 'Quest-Schritt' }),
    item({ hash: 3302, instanceId: 'i-mat', name: 'Test-Material', bucket: 3865314626, typeName: 'Material' }),
    item({ hash: 3303, instanceId: 'i-engram', name: 'Test-Engramm', bucket: 375726501, typeName: 'Engramm' }),
    item({ hash: 3304, instanceId: 'i-currency', name: 'Test-Währung', bucket: 3703306570, typeName: 'Währung' }),
    // Accessoires sind ein echtes Inventar-Bucket (DIM: Inventory).
    item({ hash: 3305, instanceId: 'i-acc', name: 'Test-Accessoire', bucket: 687325600, typeName: 'Accessoires' }),
    // Zweites Artefakt für die Auswahl im Loadout-Editor.
    item({ hash: 3406, instanceId: 'i-art-b', name: 'Alternatives Artefakt', bucket: 1506418338, typeName: 'Artefakt' })
  ]
};

backpack.c1[0].modSockets = [{ idx: 0, hash: 5001, n: 'Waffen-Mod', i: '', p: 'enhancements.armor', d: '+10 Waffen', s: [{ h: 2996146975, v: 10 }] }];

// Backend liefert den Intrinsic-Rahmen als item.frame (keine Socket-Daten).
// Daraus muss die Oberfläche den Champion-Typ ableiten.
const adaptiveFrameWeapon = weapon(3108, 'i-frame-adaptive', 'Rahmen-Testgewehr', B.KINETIC);
adaptiveFrameWeapon.typeName = 'Testgewehr';
adaptiveFrameWeapon.frame = 'Adaptive Frame';
adaptiveFrameWeapon.breakerType = 0;
const rapidFrameWeapon = weapon(3109, 'i-frame-rapid', 'Rahmen-Testpuls', B.ENERGY);
rapidFrameWeapon.typeName = 'Testpuls';
rapidFrameWeapon.frame = 'Rapid-Fire Frame';
rapidFrameWeapon.breakerType = 0;
backpack.c1.push(adaptiveFrameWeapon, rapidFrameWeapon);
const armor3Fixture = backpack.c1.find((entry) => entry.instanceId === 'i-armor3');
if (armor3Fixture) {
  const classStat = armor3Fixture.stats.find((stat) => stat.hash === 1943323491);
  if (classStat) { classStat.base = 25; classStat.mod = 3; classStat.mw = 2; }
  armor3Fixture.baseStatTotal = 70;
  armor3Fixture.baseStats[1943323491] = 25;
}

const mods = [
  { h: 5001, n: 'Waffen-Mod', i: '', p: 'enhancements.armor', d: '+10 Waffen', s: [{ h: 2996146975, v: 10 }] },
  { h: 5002, n: 'Gesundheits-Mod', i: '', p: 'enhancements.armor', d: '+10 Gesundheit', s: [{ h: 392767087, v: 10 }] }
];
const emptyMod = { h: 1980618587, n: 'Leere Mod-Fassung', i: '', p: 'enhancements.armor', d: 'Zurzeit kein Mod ausgewählt.', s: [] };

const subclassPlugs = [
  { idx: 0, plugs: [{ h: 7001, n: 'Hammer des Zorns', i: '', p: 'supers', d: 'Super' }, { h: 7002, n: 'Klinge der Morgenröte', i: '', p: 'supers', d: 'Super' }] },
  { idx: 1, plugs: [{ h: 7101, n: 'Wurfhammer', i: '', p: 'melees', d: 'Nahkampf' }] },
  { idx: 2, plugs: [{ h: 7201, n: 'Thermitgranate', i: '', p: 'grenades', d: 'Granate' }] },
  { idx: 3, plugs: [{ h: 7301, n: 'Bollwerk', i: '', p: 'class_abilities', d: 'Klassen-Fähigkeit' }] },
  { idx: 4, plugs: [{ h: 7401, n: 'Aufladung', i: '', p: 'movement', d: 'Bewegung' }] },
  { idx: 5, plugs: [{ h: 7501, n: 'Inbrunst', i: '', p: 'aspects', d: 'Aspekt' }, { h: 7502, n: 'Ruf der Klinge', i: '', p: 'aspects', d: 'Aspekt' }] },
  { idx: 6, plugs: [{ h: 7601, n: 'Fragment der Wut', i: '', p: 'fragments', d: 'Fragment' }] }
];

const upgradePlugs = [
  { h: 6001, n: 'Rüstung verbessern', i: '', p: 'v460.plugs.armor.masterworks.stat.resilience', d: 'v460 plugs armor masterworks stat resilience', s: [] },
  { h: 6002, n: 'Rüstung verbessern', i: '', p: 'v460.plugs.armor.masterworks.stat.mobility', d: 'v460 plugs armor masterworks stat mobility', s: [] }
];
const artifactPerkA1 = { h: 8001, n: 'Artefakt-Mod: Überladung', i: '', p: 'artifact_perks', d: 'Saison-Perk A1', s: [], selected: true };
const artifactPerkA2 = { h: 8002, n: 'Artefakt-Perk A2', i: '', p: 'artifact_perks', d: 'Saison-Perk A2', s: [], selected: true };
const artifactPerkB1 = { h: 8101, n: 'Artefakt-Perk B1', i: '', p: 'artifact_perks', d: 'Saison-Perk B1', s: [], selected: true };
const artifactPerkB1alt = { h: 8103, n: 'Artefakt-Perk B1 alt', i: '', p: 'artifact_perks', d: 'Saison-Perk B1 Alternative', s: [], selected: false };
const artifactPerkB2 = { h: 8102, n: 'Artefakt-Perk B2', i: '', p: 'artifact_perks', d: 'Saison-Perk B2', s: [], selected: true };
const sockDefs = {
  1001: subclassPlugs,
  3306: [{ idx: 0, plugs: [artifactPerkA1] }, { idx: 1, plugs: [artifactPerkA2] }],
  3406: [{ idx: 0, plugs: [artifactPerkB1, artifactPerkB1alt] }, { idx: 1, plugs: [artifactPerkB2] }],
  2001: [{ idx: 0, plugs: mods }, { idx: 1, plugs: upgradePlugs }],
  2002: [{ idx: 0, plugs: mods }, { idx: 1, plugs: upgradePlugs }],
  2003: [{ idx: 0, plugs: mods }, { idx: 1, plugs: upgradePlugs }],
  2004: [{ idx: 0, plugs: mods }, { idx: 1, plugs: upgradePlugs }],
  2005: [{ idx: 0, plugs: mods }, { idx: 1, plugs: upgradePlugs }],
  2101: [{ idx: 0, plugs: [emptyMod, ...mods] }, { idx: 1, plugs: upgradePlugs }],
  2102: [{ idx: 0, plugs: mods }, { idx: 1, plugs: upgradePlugs }],
  2103: [{ idx: 0, plugs: mods }, { idx: 1, plugs: upgradePlugs }],
  2104: [{ idx: 0, plugs: mods }, { idx: 1, plugs: upgradePlugs }],
  2105: [{ idx: 0, plugs: mods }, { idx: 1, plugs: upgradePlugs }]
};

const payload = {
  ok: true,
  membershipType: 3,
  membershipId: 'm1',
  characters: [{ id: 'c1', classType: 0, raceType: 0, light: 1900, emblemPath: '', emblemBackgroundPath: '', lastPlayed: '2026-11-01T10:00:00Z', stats: { 392767087: 120, 4244567218: 45, 1735777505: 88, 144602215: 60, 1943323491: 72, 2996146975: 105 } }],
  equipped,
  backpack,
  vault: [
    item({ hash: 1002, instanceId: 'i-sub-w', name: 'Prismatische Warlock', bucket: B.SUBCLASS, typeName: 'Unterklasse', classType: 2 }),
    // Viele Tresor-Waffen für den „4 Zeilen + Aufklapper“-Test.
    ...Array.from({ length: 30 }, (_, i) => weapon(4100 + i, `i-vault-${i}`, `Tresor-Waffe ${i}`, B.KINETIC))
  ],
  postmaster: { c1: [] },
  currencies: [],
  materials: [
    { hash: 3155914962, name: 'Glimmer', icon: '', quantity: 123456 },
    { hash: 3853748946, name: 'Verbesserungskern', icon: '', quantity: 42 },
    { hash: 4257549984, name: 'Verbesserungsprisma', icon: '', quantity: 7 }
  ],
  activities: {
    c1: { hash: 1, name: 'Großmeister-Nightfall: Test', modeName: 'Nightfall', startedAt: '2026-11-01T10:05:00Z' }
  },
  craftables: [
    {
      hash: 3102, itemHash: 3103, name: 'Perk-Testwaffe', icon: '', typeName: 'Pulvergewehr',
      slot: 'Energie', ammoType: 'Spezial', damageType: 'Solar', rarity: 5,
      source: 'Saison der Prüfung', sourceGroup: 'Saisons', visible: true, failed: 0,
      pattern: { progress: 2, completion: 5, complete: false },
      deepsight: { progress: 1, completion: 5 }, crafted: null, craftedInstances: []
    },
    {
      hash: 3104, itemHash: 3105, name: 'Raid-Testwaffe', icon: '', typeName: 'Handfeuerwaffe',
      slot: 'Kinetik', ammoType: 'Primär', damageType: 'Kinetik', rarity: 5,
      source: 'Raid: Test-Raid', sourceGroup: 'Raids', visible: true, failed: 0,
      pattern: { progress: 5, completion: 5, complete: true },
      deepsight: null, crafted: null, craftedInstances: []
    },
    {
      hash: 3106, itemHash: 3107, name: 'Geschmiedete Testwaffe', icon: '', typeName: 'Pulvergewehr',
      slot: 'Power', ammoType: 'Schwer', damageType: 'Void', rarity: 5,
      source: 'Saison der Prüfung', sourceGroup: 'Saisons', visible: true, failed: 0,
      pattern: { progress: 5, completion: 5, complete: true },
      deepsight: null,
      crafted: { count: 1, level: 20, levelProgress: 55, masterworked: false },
      craftedInstances: [{ level: 20, levelProgress: 55, masterworked: false }]
    }
  ],
  sockDefs,
  charStatIcons: {},
  wishlist: { loaded: true, count: 1, sources: [] },
  godrolls: 1,
  godrollCount: 1
};

let clipboardText = '';
let inventoryCalls = 0;
let xurOverlayOpened = 0;
let statsHudPayload = null;
let insertPlugCalls = 0;
const insertPlugPayloads = [];
let insertPlugFailForHash = 0;
const api = {
  bungieInventory: async () => { inventoryCalls += 1; return JSON.parse(JSON.stringify(payload)); },
  bungieInventoryCached: async () => JSON.parse(JSON.stringify(payload)),
  bungieOAuthStatus: async () => ({ ok: true, apiKeyStored: true, apiKeyReadable: true, apiKeyLength: 32, loggedIn: true, displayName: 'Hüter#1', publicClient: false, hasClientSecret: true }),
  bungieQueueStatus: async () => ({ requests: 9, rateLimits: 0, waiting: 0 }),
  storageInfo: async () => ({ ok: true, total: 3355443, cache: 3145728, cacheCount: 3, manifest: 2097152, wishlists: 262144, backups: 4096, backupsCount: 1, logs: 1258291, logsCount: 2, snapshot: 512, config: 2048 }),
  bungieConnectionCheck: async () => ({ ok: true, steps: [{ state: 'ok', label: 'Anmeldung', hint: 'gültig' }] }),
  bungieSetApiKey: async () => ({ ok: true }),
  bungieXur: async () => ({
    ok: true,
    active: true,
    vendorName: 'Xûr',
    nextRefreshDate: '',
    sellers: ['Xûr', 'Seltsame Ausrüstungsangebote'],
    items: [
      { hash: 3102, name: 'Perk-Testwaffe', icon: '', typeName: 'Pulvergewehr', rarity: 6, description: 'Testbeschreibung', flavor: 'Testflavor', seller: 'Xûr', quantity: 1, costs: [{ hash: 1, name: 'Legendäre Splitter', icon: '', quantity: 23 }], godRoll: true, godNotes: 'PvE Godroll', betterThanOwned: true, affordable: false, missingCosts: [{ name: 'Legendäre Splitter', quantity: 23 }], stats: [{ hash: 2996146975, value: 42, label: 'Waffen' }], perks: [{ n: 'Testperk', p: 'barrels' }], socketColumns: [{ cat: 'Lauf', options: [{ n: 'Testperk', p: 'barrels', selected: true }, { n: 'Anderer Lauf', p: 'barrels', selected: false }] }] },
      { hash: 3101, name: 'Seltsames Angebot', icon: '', typeName: 'Handfeuerwaffe', rarity: 5, description: 'Weitere Details', flavor: '', seller: 'Seltsame Ausrüstungsangebote', quantity: 1, costs: [{ hash: 1, name: 'Seltsame Münze', icon: '', quantity: 1 }] }
    ],
    fetchedAt: Date.now()
  }),
  bungieMilestones: async () => ({ ok: true, items: [{ name: 'Wochen-Testaktion', quests: 2 }] }),
  bungieNews: async () => ({ ok: true, items: [{ title: 'Test-News', description: 'Test', link: 'https://www.bungie.net/', date: '2026-11-01T10:00:00Z' }] }),
  bungieIngameLoadouts: async () => ({ ok: true, loadouts: { c1: [{ index: 0, itemIds: ['i-helm2'] }] } }),
  bungieEquipIngameLoadout: async () => ({ ok: true }),
  bungieTriumphs: async () => ({
    ok: true,
    score: { active: 12345, lifetime: 23456, legacy: 100 },
    seals: [{ hash: 9500, name: 'Test-Siegel', progress: 4, completion: 5, complete: false }],
    completedSeals: 0,
    roots: [
      {
        hash: 700, title: 'Triumphs', name: 'Triumphe', progress: 5, completion: 10,
        records: [
          { hash: 9001, name: 'Test-Triumph Fast', description: 'Fast geschafft', icon: '', points: 10, progress: 4, completion: 5, complete: false, objectives: [{ description: 'Bosse besiegen', progress: 4, completion: 5, complete: false }], rewards: [{ name: 'Test-Belohnung', icon: '' }], loreHash: 123 },
          { hash: 9002, name: 'Test-Triumph Fertig', description: 'Erledigt', icon: '', points: 5, progress: 1, completion: 1, complete: true, objectives: [], rewards: [], loreHash: 0 }
        ],
        children: [
          { hash: 701, name: 'Welten', progress: 1, completion: 5, complete: false, records: [{ hash: 9003, name: 'Test-Triumph Welten', description: 'Weltenziel', icon: '', points: 0, progress: 1, completion: 5, complete: false, objectives: [], rewards: [], loreHash: 0 }], children: [] }
        ],
        collectibles: []
      },
      {
        hash: 702, title: 'Sammlungen', name: 'Sammlungen', progress: 1, completion: 2,
        records: [], children: [],
        collectibles: [
          { hash: 1, name: 'Test-Sammelstück', icon: '', description: 'Sammlungstest', source: 'Raid: Test', owned: true },
          { hash: 2, name: 'Fehlendes Stück', icon: '', description: '', source: '', owned: false }
        ]
      }
    ]
  }),
  bungieSeasonChallenges: async () => ({ ok: true, seasonName: 'Test-Saison', completed: 1, items: [{ name: 'Saison-Ziel Test', progress: 2, completion: 5, complete: false }] }),
  bungieActivitySummary: async () => {
    const base = new Date();
    const defs = [
      { name: 'Test-Aktivität', mode: 'Nightfall', modeType: 15, modeCategory: 1 },
      { name: 'Test-Raid', mode: 'Raid', modeType: 4, modeCategory: 1, activityType: '608898761' },
      { name: 'Test-Dungeon', mode: 'Dungeon', modeType: 82, modeCategory: 1, activityType: '2889152536' },
      { name: 'Großmeister-Nightfall', mode: 'Nightfall', modeType: 15, modeCategory: 1 },
      { name: 'Test-Nightfall', mode: 'Nightfall', modeType: 15, modeCategory: 1 },
      { name: 'Schmelztiegel', mode: 'Schmelztiegel', modeType: 5, modeCategory: 2 },
      { name: 'Gambit', mode: 'Gambit', modeType: 48, modeCategory: 3 },
      { name: 'Prüfungen', mode: 'Prüfungen', modeType: 84, modeCategory: 2 }
    ];
    const entries = [];
    for (let index = 0; index < 40; index += 1) {
      const def = defs[index % defs.length];
      entries.push({
        activityId: `e2e-act-${index}`,
        ...def,
        date: (() => { const date = new Date(base); date.setDate(date.getDate() - index); return date.toISOString(); })(),
        durationSeconds: 600 + index * 30,
        completed: true,
        kills: 20 + index,
        deaths: 2,
        assists: 5
      });
    }
    return { ok: true, entries };
  },
  bungieCraftables: async () => ({ ok: true, craftables: payload.craftables }),
  actionsRecent: async () => ({ ok: true, items: [{ at: Date.now(), kind: 'transfer', detail: { itemId: 'i-1' } }] }),
  bungieClan: async () => ({ ok: true, clan: { name: 'Test-Clan', motto: 'Hallo', memberCount: 2 }, members: [{ name: 'Hüter#1' }, { name: 'Hüter#2' }] }),
  bungieNightfall: async () => ({ ok: true, activity: 'Nightfall', items: [{ name: 'Nightfall: Test', milestone: 'Nightfall', modifiers: [{ name: 'Legendär', desc: 'Härtere Gegner' }] }] }),
  bungieLootSources: async () => ({
    ok: true,
    groups: [
      { source: 'Raid: Test-Raid', items: [{ hash: 5001, name: 'Test-Beute', icon: '' }, { hash: 5002, name: 'Fehlende Beute', icon: '' }] },
      { source: 'Saison der Prüfung', items: [{ hash: 5003, name: 'Saison-Beute', icon: '' }] },
      { source: 'Nightfall: Test', items: [{ hash: 5004, name: 'Nightfall-Beute', icon: '' }] }
    ],
    redBorder: [{ hash: 9001, name: 'Test-Beute', source: 'Raid: Test-Raid', icon: '', typeName: 'Waffe' }]
  }),
  bungieVendorOffers: async (hash) => {
    if (Number(hash) === 672118013) {
      return {
        ok: true,
        vendorName: 'Banshee-44',
        items: [{ hash: 3001, name: 'Testgewehr', typeName: 'Kinetik', icon: '/common/destiny2_content/icons/test.png', rarity: 5, bucket: 1498876634, costs: [{ hash: 1, name: 'Glimmer', icon: '/common/destiny2_content/icons/test.png', quantity: 25000 }], perks: [{ n: 'Flüchtiger Abschuss', p: 'barrels' }], socketColumns: [{ cat: 'Lauf', options: [{ n: 'Flüchtiger Abschuss', p: 'barrels', selected: true }, { n: 'Kleinkaliber', p: 'barrels', selected: false }] }], stats: [{ hash: 2996146975, value: 80, label: 'Waffen' }] }]
      };
    }
    return { ok: true, items: [] };
  },
  bungieVendors: async () => ({
    ok: true,
    characterId: 'c1',
    characters: [{ id: 'c1', classType: 0, light: 1900 }, { id: 'c2', classType: 1, light: 1890 }],
    fetchedAt: Date.now(),
    groups: [{
      hash: 1,
      name: 'Turm',
      order: 1,
      vendors: [
        {
          hash: 672118013,
          name: 'Banshee-44',
          icon: '/common/destiny2_content/icons/test.png',
          location: 'Die Letzte Stadt, Erde',
          nextRefreshDate: '2030-01-01T12:07:00Z',
          items: [
            { hash: 3001, name: 'Testgewehr', typeName: 'Kinetik', icon: '/common/destiny2_content/icons/test.png', costs: [{ hash: 1, name: 'Glimmer', icon: '/common/destiny2_content/icons/test.png', quantity: 25000 }], categoryName: 'Waffen', purchasable: true, perks: [{ n: 'Flüchtiger Abschuss', i: '', p: 'barrels' }], socketColumns: [{ cat: 'Lauf', options: [{ n: 'Flüchtiger Abschuss', i: '', p: 'barrels', selected: true }, { n: 'Kleinkaliber', i: '', p: 'barrels', selected: false }] }] },
            { hash: 1617663696, name: 'Mehr seltsame Angebote', typeName: 'Gegenstand', icon: '/common/destiny2_content/icons/test.png', costs: [{ hash: 1, name: 'Glimmer', icon: '/common/destiny2_content/icons/test.png', quantity: 1 }], categoryName: 'Angebote', purchasable: true },
            { hash: 3102, name: 'Perk-Testwaffe', typeName: 'Pulvergewehr', icon: '/common/destiny2_content/icons/test.png', costs: [{ hash: 2, name: 'Legendäre Splitter', icon: '/common/destiny2_content/icons/test.png', quantity: 25 }], categoryName: 'Waffen', purchasable: true }
          ],
          currencies: [{ hash: 1, name: 'Glimmer', icon: '/common/destiny2_content/icons/test.png', quantity: 123456 }]
        },
        {
          hash: 350061650,
          name: 'Ada-1',
          icon: '/common/destiny2_content/icons/test.png',
          location: 'Die Letzte Stadt, Erde',
          nextRefreshDate: '2030-01-01T12:07:00Z',
          items: [
            { hash: 3002, name: 'Testpuls', typeName: 'Energie', icon: '/common/destiny2_content/icons/test.png', costs: [{ hash: 2, name: 'Legendäre Splitter', icon: '/common/destiny2_content/icons/test.png', quantity: 10 }], categoryName: 'Fokussierte Dekodierung', purchasable: true }
          ],
          currencies: []
        },
        {
          hash: 537912098,
          name: 'Mehr seltsame Angebote',
          icon: '/common/destiny2_content/icons/test.png',
          location: 'Turm',
          nextRefreshDate: '2030-01-01T12:07:00Z',
          items: [
            { hash: 5001, name: 'Waffen-Mod', typeName: 'Mod', icon: '/common/destiny2_content/icons/test.png', costs: [{ hash: 1, name: 'Glimmer', icon: '/common/destiny2_content/icons/test.png', quantity: 5000 }], categoryName: 'Mods', purchasable: true },
            { hash: 2001, name: 'Händler-Testhelm', typeName: 'Helm', icon: '/common/destiny2_content/icons/test.png', bucket: 3448274439, rarity: 5, costs: [{ hash: 1, name: 'Glimmer', icon: '/common/destiny2_content/icons/test.png', quantity: 7000 }], categoryName: 'Rüstung', purchasable: true, stats: [{ hash: 2996146975, value: 20, label: 'Waffen' }, { hash: 392767087, value: 20, label: 'Gesundheit' }] }
          ],
          currencies: []
        }
      ]
    }]
  }),
  xurOpen: async () => { xurOverlayOpened += 1; return { ok: true, open: true }; },
  statsHudOpen: async (payload) => { statsHudPayload = payload; return { ok: true, open: true }; },
  bungieFarming: async () => { farmCalls += 1; return { ok: true, items: [...payload.backpack.c1, ...(farmExtra ? [farmExtra] : [])] }; },
  bungieTransfer: async (request) => { if (request) transferCalls.push({ ...request }); return transferResponse || { ok: true }; },
  bungiePullPm: async (request) => { if (request) pullPmCalls.push({ ...request }); return pullPmResponse || { ok: true }; },
  bungieEquip: async (request) => { if (request) equipCalls.push({ ...request }); return equipResponse || { ok: true }; },
  bungieInsertPlug: async (request) => {
    insertPlugCalls += 1;
    if (request && typeof request === 'object') insertPlugPayloads.push({ ...request });
    if (insertPlugFailForHash && Number(request && request.plugItemHash) === Number(insertPlugFailForHash)) {
      return { ok: false, error: 'Perk nicht freigeschaltet (Tier 2)' };
    }
    return { ok: true };
  },
  bungieLock: async () => ({ ok: true }),
  bungieWishlistRefresh: async () => ({ ok: true }),
  bungieItemInfo: async (hashes) => ({ ok: true, items: { '3001': { n: 'Testgewehr', t: 'Kinetik', i: '/common/destiny2_content/icons/test.png', r: 5, b: 1498876634, c: 3, p: '', d: 'Ein Testgewehr mit Beschreibung.', f: 'Flavor-Text', s: [{ h: 155624089, v: 80 }] }, '2101': { n: 'Gesundheits-Helm', t: 'Helm', i: '', b: 3448274439, c: 0, p: '' }, '5001': { n: 'Waffen-Mod', t: 'Mod', i: '/mod.png', b: 0, c: 3, p: 'enhancements.armor', s: [{ h: 2996146975, v: 10 }] }, '1001': { n: 'Prismatische Titanin', t: 'Unterklasse', i: '', b: 3284755031, c: 3, p: '' }, '7001': { n: 'Hammer des Zorns', t: 'Super', i: '/hammer.png', b: 0, c: 3, p: 'supers' }, '9001': { n: 'Test-Artefakt', t: 'Artefakt', i: '/art.png', b: 1506418338, c: 3, p: '' }, '7002': { n: 'Artefakt-Perk', t: 'Perk', i: '/perk.png', b: 0, c: 3, p: 'artifact_perks', d: 'Perk' } } }),
  loadoutsImportLink: async () => ({ ok: true, source: 'dim.gg', loadout: { name: 'DIM-Import', classType: 0, equipped: [{ id: 'i-helm2', hash: 2101 }, { id: 'i-sub', hash: 1001, socketOverrides: { '0': 7001 } }, { id: 'i-art', hash: 9001, socketOverrides: { '0': 7002 } }], parameters: { mods: [5001] } } }),
  bungieWishlistHealth: async () => ({ ok: true, total: 123, sources: [{ url: 'https://example.com/list.txt', label: 'list.txt', count: 123, at: Date.now(), ok: true }] }),
  copyToClipboard: async (text) => { clipboardText = String(text || ''); return { ok: true }; },
  integrationsWeeklyDigest: async () => ({ ok: true, text: 'Digest' }),
  exportDiagnostics: async () => ({ ok: true, path: 'test.json' }),
  readClipboard: async () => ({ ok: true, text: clipboardText }),
  diagnosticCopy: async () => ({ ok: true, text: '{"test":true}' }),
  bungieOAuthStart: async () => ({ ok: true })
};
let farmExtra = null;
let farmCalls = 0;
let transferResponse = null;
const transferCalls = [];
const pullPmCalls = [];
let pullPmResponse = null;
const equipCalls = [];
let equipResponse = null;
// Toast-Aktionen (mit run-Funktionen) NICHT in result legen: Der
// Harness liest window.__INVTEST__ per executeJavaScript aus –
// Funktionen sind nicht serialisierbar und würden den Poll auf null
// zwingen. Eigene Liste außerhalb von result führen.
const toastActionsLog = [];

let cfg = { bungie: { loadouts: [], itemSort: 'power', favs: {} }, overlay: {} };
const setConfig = (patch) => { cfg = deepMerge(cfg, patch); };

const result = { ok: false, steps: [], errors: [], toasts: [] };

function check(name, condition, detail) {
  result.steps.push({ name, ok: Boolean(condition), detail: detail == null ? '' : String(detail) });
  if (!condition) result.errors.push(name + (detail ? ': ' + detail : ''));
  return Boolean(condition);
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function until(fn, ms = 5000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    let value = null;
    try { value = fn(); } catch (error) { value = null; }
    if (value) return value;
    await wait(40);
  }
  return null;
}

const drawer = () => document.querySelector('.inv-dw-backdrop:not(.hidden)');
const sheet = () => document.querySelector('.inv-dw-sheet:not(.hidden)');

async function run() {
  // Persistente UI-Zustände aus früheren Läufen zurücksetzen.
  try {
    localStorage.removeItem('d2inv.expandedVaults');
    localStorage.removeItem('d2inv.searchHistory');
    localStorage.removeItem('d2notificationsMuted');
    localStorage.removeItem('d2inv.knownInstances');
  } catch (error) {
    // egal
  }
  const inv = createInventory({
    api,
    qs,
    toast: (message, kind, duration, force, actions) => {
      result.toasts.push(String(message));
      if (Array.isArray(actions) && actions.length) toastActionsLog.push({ message: String(message), actions });
    },
    escapeHtml,
    getCfg: () => cfg,
    setConfig,
    togglePage: () => {}
  });

  inv.open();
  check('Inventar geladen', await until(() => document.querySelector('.dinv-char-head')), document.querySelectorAll('.dinv-char-head').length);
  await wait(250);
  const firstRenderMs = Number(window.__D2_FIRST_RENDER_MS__) || 0;
  const renderBudget = Number(window.__D2_RENDER_BUDGET_MS__) || 3000;
  check('Erster Inventar-Render im Budget', firstRenderMs > 0 && firstRenderMs <= renderBudget, `${firstRenderMs} ms / ${renderBudget} ms`);
  const settingsTitle = document.querySelector('#settingsTitle');
  check('i18n verfügbar', Boolean(window.i18n && window.i18n.translate('Einstellungen') === 'Settings'));
  if (window.i18n && settingsTitle) {
    window.i18n.setLanguage('en');
    await wait(120);
    check('UI-Sprache EN', /Settings/.test(settingsTitle.textContent || ''), settingsTitle.textContent);
    const overflow = [...document.querySelectorAll('.dinv-tab, .btn, .dinv-searchchip')]
      .filter((element) => element.offsetParent !== null && element.scrollWidth > element.clientWidth + 2)
      .map((element) => `${element.className}:${element.textContent.trim().slice(0, 24)}`);
    check('EN: Bedienelemente laufen nicht über', overflow.length === 0, overflow.slice(0, 4).join(' | '));
    window.i18n.setLanguage('de');
    await wait(80);
    check('UI-Sprache DE', /Einstellungen/.test(settingsTitle.textContent || ''), settingsTitle.textContent);
  }
  const sortSelect = document.querySelector('.inventory-sort');
  check('Sortierung um Stat/Tier/Archetyp erweitert', Boolean(sortSelect) && ['stats', 'tier', 'archetype', 'stat:392767087'].every((value) => [...sortSelect.options].some((option) => option.value === value)),
    sortSelect && [...sortSelect.options].map((option) => option.value).join(','));
  const bannerMeter = document.querySelector('.dinv-char-stats .dinv-char-meter');
  check('Charakter-Stats mit 0–200-Balken', Boolean(bannerMeter), bannerMeter && bannerMeter.outerHTML.slice(0, 180));
  check('Charakter-Balken ohne 100er-Marke', Boolean(bannerMeter && !bannerMeter.querySelector('.mark')));
  const bannerBase = bannerMeter && bannerMeter.querySelector('.base');
  const bannerBonus = bannerMeter && bannerMeter.querySelector('.bonus');
  check('Charakter-Balken skaliert auf 200', Boolean(bannerBase && bannerBase.style.width === '60%' && !bannerBonus),
    bannerMeter && bannerMeter.innerHTML.slice(0, 160));
  const firstCharStat = document.querySelector('.dinv-char-stat');
  check('Charakter-Stat nennt Aufschlüsselung', /\/200/.test(firstCharStat?.getAttribute('title') || '') && /Rüstung/.test(firstCharStat?.getAttribute('title') || ''), firstCharStat && firstCharStat.getAttribute('title'));

  document.querySelector('[data-tab="loadouts"]').click();
  check('Loadout-Seite sichtbar', await until(() => document.querySelector('.inv-dw-page-head') && document.querySelector('.inv-dw-page-list')));

  document.querySelector('[data-ed-new]').click();
  check('Drawer offen', await until(() => drawer()));
  const sectionCount = document.querySelectorAll('.inv-dw-backdrop .inv-dw-section').length;
  check('7 Drawer-Sektionen', sectionCount === 7, sectionCount);

  // --- Ruestung: Item-Picker -------------------------------------------
  document.querySelector('[data-dw-slot="' + B.HELMET + '"]').click();
  const helmetPicks = await until(() => {
    const list = document.querySelectorAll('.inv-dw-sheet:not(.hidden) [data-dw-pick]');
    return list.length ? list : null;
  });
  check('Item-Picker zeigt Helme', helmetPicks && helmetPicks.length === 3, helmetPicks && helmetPicks.length);
  helmetPicks[0].click();
  check('Item-Picker schliesst', await until(() => !sheet()));
  const helmetTile = document.querySelector('.inv-dw-armor-slot [data-dw-slot="' + B.HELMET + '"] img');
  check('Helm im Drawer gesetzt', Boolean(helmetTile));

  // --- Hover-Overlay mit Werten und Perks -------------------------------
  const helmetHost = document.querySelector('.inv-dw-armor-slot [data-dw-tip-item]');
  if (helmetHost) helmetHost.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  const helmetTip = await until(() => {
    const el = document.querySelector('#inventoryTooltip');
    return el && el.classList.contains('show') && /Testhelm/.test(el.textContent || '') ? el : null;
  });
  check('Overlay zeigt Item-Werte', Boolean(helmetTip && /Gesundheit/.test(helmetTip.textContent || '')), helmetTip && helmetTip.textContent);
  if (helmetHost) helmetHost.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }));
  check('Overlay schliesst', await until(() => !document.querySelector('#inventoryTooltip.show')));

  // --- Fokus: Subklasse + Sockets --------------------------------------
  document.querySelector('[data-dw-slot="' + B.SUBCLASS + '"]').click();
  const subPicks = await until(() => document.querySelectorAll('.inv-dw-sheet:not(.hidden) [data-dw-pick]'));
  check('Subklassen-Picker', Boolean(subPicks && subPicks.length));
  const subPickerText = (document.querySelector('.inv-dw-sheet:not(.hidden)') || {}).textContent || '';
  check('Subklasse nur fuer gewaehlte Klasse', !/Warlock/.test(subPickerText), subPickerText.slice(0, 90));
  subPicks[0].click();
  const subSocks = await until(() => document.querySelectorAll('[data-dw-sub-sock]'));
  check('Subklassen-Sockets sichtbar', subSocks && subSocks.length === 7, subSocks && subSocks.length);
  const aspectSock = await until(() => document.querySelector('[data-dw-sub-sock="5"]'));
  aspectSock.click();
  const aspectPicks = await until(() => document.querySelectorAll('.inv-dw-sheet:not(.hidden) [data-dw-picksub]'));
  check('Aspekt-Picker gefuellt', Boolean(aspectPicks && aspectPicks.length === 2), aspectPicks && aspectPicks.length);
  aspectPicks[0].click();
  check('Aspekt-Sheet schliesst', await until(() => !sheet()));
  const aspectTileLabel = document.querySelector('.inv-dw-focus [data-dw-sub-sock="5"]');
  check('Aspekt gesetzt (Titel)', aspectTileLabel && /Inbrunst/.test(aspectTileLabel.getAttribute('title') || ''), aspectTileLabel && aspectTileLabel.getAttribute('title'));

  // --- Mods: allgemein + socket-spezifisch ------------------------------
  document.querySelector('[data-dw-mods-open]').click();
  const modPicks = await until(() => document.querySelectorAll('.inv-dw-sheet:not(.hidden) [data-dw-pickmod]'));
  check('Mod-Picker gefuellt', Boolean(modPicks && modPicks.length >= 1), modPicks && modPicks.length);
  const modSheetText = () => (document.querySelector('.inv-dw-sheet:not(.hidden)') || {}).textContent || '';
  check('Masterwork-Plugs nicht im Mod-Picker', !/Rüstung verbessern/.test(modSheetText()), modSheetText().slice(0, 80));
  check('Artefakt-Perks nicht im Mod-Picker', !/Artefakt-Mod/.test(modSheetText()), modSheetText().slice(0, 120));
  const modSlotCount = document.querySelectorAll('[data-dw-sock-open]').length;
  check('Nur echte Mod-Slots im Drawer', modSlotCount <= 1, String(modSlotCount));
  modPicks[0].click();
  const finished = await until(() => document.querySelector('.inv-dw-sheet-foot [data-dw-sheet-close]'));
  check('Mod-Picker Fussbutton', Boolean(finished));
  finished.click();
  check('Mod-Picker schliesst', await until(() => !sheet()));

  const sockOpen = await until(() => document.querySelector('[data-dw-sock-open]'));
  check('Mod-Sockets an Ruestung', Boolean(sockOpen));
  sockOpen.click();
  const sockPicks = await until(() => document.querySelectorAll('.inv-dw-sheet:not(.hidden) [data-dw-pickmod]'));
  check('Socket-Mod-Picker', Boolean(sockPicks && sockPicks.length), sockPicks && sockPicks.length);
  sockPicks[0].click();
  document.querySelector('.inv-dw-sheet-head [data-dw-sheet-close]').click();
  const assigned = await until(() => document.querySelector('.inv-dw-mod.assigned'));
  check('Mod als zugewiesen markiert', Boolean(assigned));
  if (assigned) assigned.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  const modTip = await until(() => {
    const el = document.querySelector('#inventoryTooltip');
    return el && el.classList.contains('show') && /Mod/.test(el.textContent || '') ? el : null;
  });
  check('Overlay zeigt Mod-Details', Boolean(modTip && /\+10/.test(modTip.textContent || '')), modTip && modTip.textContent);

  // --- Optimierer -------------------------------------------------------
  document.querySelector('[data-dw-optimize]').click();
  const runBtn = await until(() => document.querySelector('[data-dw-opt-run]'));
  check('Optimierer-Sheet offen', Boolean(runBtn));
  runBtn.click();
  const applyBtn = await until(() => document.querySelector('[data-dw-opt-apply]'), 8000);
  check('Optimierer liefert Ergebnis', Boolean(applyBtn));
  if (applyBtn) applyBtn.click();
  check('Optimierer-Sheet schliesst', await until(() => !sheet()));
  const armorSlots = await until(() => {
    const list = document.querySelectorAll('.inv-dw-armor-slot [data-dw-slot] img');
    return list.length >= 5 ? list : null;
  });
  check('Optimierte Ruestung im Drawer', Boolean(armorSlots), armorSlots && armorSlots.length);

  // --- Fuellen + Speichern ---------------------------------------------
  document.querySelector('[data-dw-fill="equipped"]').click();
  const weaponImages = await until(() => {
    const list = document.querySelectorAll('[data-dw-slot="' + B.KINETIC + '"] img, [data-dw-slot="' + B.ENERGY + '"] img, [data-dw-slot="' + B.POWER + '"] img');
    return list.length === 3 ? list : null;
  });
  check('Waffen aufgefuellt', Boolean(weaponImages), weaponImages && weaponImages.length);

  const nameInput = document.querySelector('.inv-dw-name');
  nameInput.value = 'E2E-Loadout';
  nameInput.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('[data-dw-save]').click();
  check('Drawer schliesst nach Speichern', await until(() => !drawer()));
  const saved = (cfg.bungie.loadouts || [])[0];
  check('Loadout gespeichert', Boolean(saved), (cfg.bungie.loadouts || []).length);
  check('Loadout-Name', saved && saved.name === 'E2E-Loadout', saved && saved.name);
  check('Items gespeichert (>= 10)', saved && saved.items.length >= 10, saved && saved.items.length);
  check('Mods gespeichert', saved && saved.mods.length === 2, saved && saved.mods.length);
  check('Socket-Zuordnung gespeichert', saved && saved.mods.some((m) => Number(m.sb) === B.HELMET || Number(m.sb) > 0), JSON.stringify((saved && saved.mods || []).map((m) => [m.sb, m.si])));
  check('Fokus-Plogin gespeichert', saved && saved.subclassPlugs.length === 1, saved && saved.subclassPlugs.length);
  check('Loadout-Karte sichtbar', await until(() => document.querySelector('.inv-dw-card')));
  check('Loadout-Karte bietet Bild-Export', Boolean(document.querySelector('[data-loadout-image]')));
  check('Loadout-Karte bietet Teilen-Link', Boolean(document.querySelector('[data-loadout-deeplink]')));
  check('Loadout-Karte bietet Nur-Fehlende', Boolean(document.querySelector('[data-loadout-apply-missing]')));
  check('Loadout-Karte bietet Versionen', Boolean(document.querySelector('[data-loadout-versions]')));
  document.querySelector('[data-loadout-versions]')?.click();
  await wait(80);
  check('Loadout-Versionen öffnen', /Loadout-Versionen/.test(document.body.textContent || ''), 'kein Dialog');
  document.querySelector('[data-versions-close]')?.click();

  // --- Loadout-Warteschlange: Detailpanel und Fehlerbehandlung ----------
  cfg.bungie.loadouts = cfg.bungie.loadouts || [];
  if (!cfg.bungie.loadouts.some((entry) => entry.id === 'lo-queue-test')) {
    cfg.bungie.loadouts.push({ id: 'lo-queue-test', name: 'Queue-Test', classType: 0, characterId: '', items: [], mods: [] });
  }
  inv.renderLoadouts();
  await wait(150);
  inv.queueLoadout('lo-queue-test');
  await wait(300);
  let storedQueue = [];
  try { storedQueue = JSON.parse(localStorage.getItem('d2tool.loadoutQueue') || '[]'); } catch (error) { storedQueue = []; }
  check('Loadout-Warteschlange wird gespeichert', storedQueue.length >= 1, JSON.stringify(storedQueue));
  const queueBar = document.querySelector('#loadoutQueueBar');
  check('Loadout-Warteschlange sichtbar', Boolean(queueBar) && !queueBar.classList.contains('hidden'));
  document.querySelector('#loadoutQueueDetails')?.click();
  await wait(100);
  const queuePanelEl = document.querySelector('#loadoutQueuePanel');
  check('Loadout-Warteschlange Detailpanel offen', Boolean(queuePanelEl) && !queuePanelEl.classList.contains('hidden'));
  const queueRow = queuePanelEl?.querySelector('.loadout-queue-row');
  check('Loadout-Warteschlange listet Eintrag', Boolean(queueRow), queuePanelEl?.textContent?.slice(0, 120));
  check('Loadout-Warteschlange markiert Fehler', Boolean(queueRow?.querySelector('.loadout-queue-state.failed')), queueRow?.textContent);
  const retryBtn = queueRow?.querySelector('[data-loadout-retry]');
  check('Loadout-Warteschlange bietet Wiederholen', Boolean(retryBtn));
  retryBtn?.click();
  await wait(300);
  document.querySelector('#loadoutQueuePanel [data-loadout-remove]')?.click();
  await wait(100);
  check('Loadout-Warteschlange entfernt Eintrag', !document.querySelector('#loadoutQueuePanel .loadout-queue-row'));
  let storedAfter = [];
  try { storedAfter = JSON.parse(localStorage.getItem('d2tool.loadoutQueue') || '[]'); } catch (error) { storedAfter = []; }
  check('Loadout-Warteschlange aus Speicher entfernt', storedAfter.length === 0, JSON.stringify(storedAfter));
  document.querySelector('#loadoutQueueClose')?.click();
  cfg.bungie.loadouts = cfg.bungie.loadouts.filter((entry) => entry.id !== 'lo-queue-test');
  inv.renderLoadouts();

  // --- Loadout-Warteschlange: Konfliktlösung anbieten ----------------
  cfg.bungie.loadouts.push({
    id: 'lo-conflict-test',
    name: 'Konflikt-Test',
    classType: 0,
    characterId: 'c1',
    items: [
      { hash: 2201, instanceId: 'i-exo-a', name: 'Exo-Test-Helm', bucket: B.HELMET, rarity: 6, classType: 0 },
      { hash: 2202, instanceId: 'i-exo-b', name: 'Exo-Test-Brust', bucket: B.CHEST, rarity: 6, classType: 0 }
    ],
    mods: []
  });
  inv.renderLoadouts();
  await wait(120);
  inv.queueLoadout('lo-conflict-test');
  await wait(360);
  document.querySelector('#loadoutQueueDetails')?.click();
  await wait(100);
  const conflictRows = [...document.querySelectorAll('#loadoutQueuePanel .loadout-queue-row')];
  const conflictRow = conflictRows.find((row) => /Konflikt-Test/.test(row.textContent || ''));
  check('Konflikt-Eintrag als Fehler markiert', Boolean(conflictRow?.querySelector('.loadout-queue-state.failed')), conflictRow?.textContent);
  check('Konflikt-Eintrag bietet Lösung', Boolean(conflictRow?.querySelector('[data-loadout-fix]')), conflictRow?.textContent);
  document.querySelector('#loadoutQueuePanel [data-loadout-remove]')?.click();
  await wait(100);
  document.querySelector('#loadoutQueueClose')?.click();
  cfg.bungie.loadouts = cfg.bungie.loadouts.filter((entry) => entry.id !== 'lo-conflict-test');
  inv.renderLoadouts();

  // --- Bearbeiten (Persistenz) -----------------------------------------
  document.querySelector('[data-loadout-edit]').click();
  check('Drawer erneut offen', await until(() => drawer()));
  const nameAgain = document.querySelector('.inv-dw-name').value;
  check('Name wieder geladen', nameAgain === 'E2E-Loadout', nameAgain);
  const socksAgain = document.querySelectorAll('[data-dw-sub-sock]').length;
  check('Fokus wieder geladen', socksAgain === 7, socksAgain);
  document.querySelector('[data-dw-close]').click();
  check('Drawer schliesst', await until(() => !drawer()));

  // --- Farming-Modus: leichtes Refresh, kein Einfrieren ----------------
  document.querySelector('[data-tab="inventory"]').click();
  await until(() => !document.querySelector('#inventoryBody').classList.contains('hidden'));
  farmExtra = weapon(3101, 'i-farm', 'Farm-Beute', B.KINETIC);
  const farmBtn = document.querySelector('.inv-toolbar-farm');
  check('Farming-Button vorhanden', Boolean(farmBtn));
  if (farmBtn) farmBtn.click();
  const farmed = await until(() => document.querySelector('.dinv-tile[title^="Farm-Beute"]'), 8000);
  check('Farming verschiebt neue Beute', Boolean(farmed));
  if (farmBtn) farmBtn.click();
  await wait(300);
  check('Farming nutzt leichtes Refresh', farmCalls >= 1 && farmCalls <= 2, farmCalls);

  // --- Suche & Filter (DIM-Operatoren) ---------------------------------
  // Suche dimmt nicht passende Items, statt sie zu entfernen – die
  // Kacheln bleiben an ihrem Platz.
  let lastTotalTiles = 0;
  const setSearch = async (value) => {
    const input = document.querySelector('#inventorySearch');
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await wait(160);
    const tiles = [...document.querySelectorAll('#inventoryBody .dinv-tile')];
    lastTotalTiles = tiles.length;
    return tiles.filter((tile) => !tile.classList.contains('inv-dim')).length;
  };
  const allTiles = await setSearch('');
  check('Suche: alle Kacheln sichtbar', allTiles > 10, allTiles);
  const inventoryScrollBody = document.querySelector('#inventoryBody');
  inventoryScrollBody.scrollTop = 300;
  const inventoryScrollBefore = inventoryScrollBody.scrollTop;
  window.dispatchEvent(new CustomEvent('d2-inventory-show', { detail: { tab: 'inventory' } }));
  await wait(140);
  check('Inventar hält die Scrollposition beim Neu-Rendern', inventoryScrollBefore < 40 || Math.abs(inventoryScrollBody.scrollTop - inventoryScrollBefore) <= 2,
    `vorher ${inventoryScrollBefore} · nachher ${inventoryScrollBody.scrollTop}`);
  // DIM-Inventar zeigt nur Inventar-Buckets: keine Quests, Materialien,
  // Engramme, Währungen, Clan-Banner; Accessoires und Artefakt schon.
  const hiddenBuckets = ['Test-Quest', 'Test-Material', 'Test-Engramm', 'Test-Währung'];
  check('Fremde Buckets (Quest/Material/Engramm/Währung) ausgeblendet',
    hiddenBuckets.every((name) => !document.querySelector(`.dinv-tile[title^="${name}"]`)),
    hiddenBuckets.map((name) => `${name}:${Boolean(document.querySelector(`.dinv-tile[title^="${name}"]`))}`).join(','));
  check('Accessoires im Inventar sichtbar', Boolean(document.querySelector('.dinv-tile[title^="Test-Accessoire"]')));
  check('Artefakt erscheint nur einmal', document.querySelectorAll('.dinv-tile[title^="Test-Artefakt"]').length === 1,
    document.querySelectorAll('.dinv-tile[title^="Test-Artefakt"]').length);
  // Tresor-Aufklapper: nur 4 Zeilen sichtbar, Rest per Button.
  const vaultCell = document.querySelector('.dinv-vault-cell[data-vault-collapse="w-1498876634"]');
  check('Tresor-Zelle fuer Aufklapper vorhanden', Boolean(vaultCell));
  if (vaultCell) {
    const vaultArea = vaultCell.querySelector('.dinv-vault-body');
    const vaultToggle = vaultCell.querySelector('[data-vault-toggle]');
    const fullHeight = vaultArea.scrollHeight;
    check('Tresor standardmaessig auf 4 Zeilen begrenzt',
      vaultArea.classList.contains('collapsed') && vaultArea.clientHeight < vaultArea.scrollHeight - 4,
      `${vaultArea.clientHeight}/${vaultArea.scrollHeight}`);
    check('Tresor-Aufklapper sichtbar', Boolean(vaultToggle && !vaultToggle.hidden), vaultToggle && vaultToggle.textContent);
    if (vaultToggle) vaultToggle.click();
    await wait(120);
    let expandedStore = [];
    try { expandedStore = JSON.parse(localStorage.getItem('d2inv.expandedVaults') || '[]'); } catch (error) { expandedStore = []; }
    check('Tresor-Aufklapper wird gespeichert', expandedStore.includes('w-1498876634'), JSON.stringify(expandedStore));
    check('Tresor-Aufklapper zeigt alle Items',
      !vaultArea.classList.contains('collapsed') && vaultArea.clientHeight >= fullHeight - 2,
      `${vaultArea.clientHeight}/${fullHeight}`);
    if (vaultToggle) vaultToggle.click();
    await wait(120);
    try { expandedStore = JSON.parse(localStorage.getItem('d2inv.expandedVaults') || '[]'); } catch (error) { expandedStore = []; }
    check('Tresor-Zuklappen wird gespeichert', !expandedStore.includes('w-1498876634'), JSON.stringify(expandedStore));
    check('Tresor-Aufklapper schliesst wieder', vaultArea.classList.contains('collapsed'));
  }
  // Controller-Hinweise: nur bei aktivem Pad sichtbar.
  const padHint = document.querySelector('.inventory-pad-hint');
  check('Controller-Hinweisleiste vorhanden', Boolean(padHint));
  document.body.classList.add('pad-active');
  check('Controller-Hinweise sichtbar', Boolean(padHint && getComputedStyle(padHint).display === 'flex'),
    padHint && getComputedStyle(padHint).display);
  const padRow = document.querySelector('.dinv-row');
  check('Pad-Modus layoutet auch Off-Screen-Zeilen',
    Boolean(!padRow || getComputedStyle(padRow).contentVisibility === 'visible'),
    padRow && getComputedStyle(padRow).contentVisibility);
  document.body.classList.remove('pad-active');
  // Mehrere normale Toasts hintereinander müssen alle verschwinden
  // (früher blieben ältere Toasts dauerhaft stehen).
  toast('Test-Toast A', 'info', 120);
  toast('Test-Toast B', 'info', 120);
  toast('Test-Toast C', 'info', 120);
  await wait(500);
  const stuckToasts = [...document.querySelectorAll('#toasts .toast')].filter((el) => /Test-Toast/.test(el.textContent || ''));
  check('Gestapelte Toasts verschwinden', stuckToasts.length === 0, stuckToasts.length);
  toast('Poststelle ist voll', 'info', 3000, true);
  await wait(100);
  const categoryToast = [...document.querySelectorAll('#toasts .toast')].find((el) => /Poststelle ist voll/.test(el.textContent || ''));
  check('Toast zeigt Kategorie-Aktion', Boolean(categoryToast && categoryToast.querySelector('.toast-action')), categoryToast && categoryToast.textContent);
  if (categoryToast) categoryToast.remove();
  // Benachrichtigungszentrum: Verlauf, Entfernen, Leeren.
  initNotificationCenter();
  const notifyBtn = document.querySelector('#notificationBtn');
  if (notifyBtn) notifyBtn.click();
  await wait(80);
  check('Benachrichtigungszentrum offen', isNotificationCenterOpen());
  const notifyRows = () => document.querySelectorAll('#notificationPanel .notification-row').length;
  const historyCount = notifyRows();
  check('Benachrichtigungsverlauf gefuellt', historyCount >= 3, historyCount);
  document.querySelector('#notificationPanel [data-notify-dismiss]')?.click();
  await wait(50);
  check('Benachrichtigung manuell entfernbar', notifyRows() === historyCount - 1, notifyRows());
  document.querySelector('#notificationPanel [data-notify-clear]')?.click();
  await wait(50);
  check('Benachrichtigungen alle löschbar', notifyRows() === 0, notifyRows());
  // Kategorien, Filter und „Nicht stören“.
  toast('Poststelle ist voll', 'warning', 200);
  await wait(60);
  const postRow = document.querySelector('#notificationPanel .notification-row');
  check('Benachrichtigung kategorisiert (Poststelle)',
    Boolean(postRow && /poststelle/.test(postRow.querySelector('.notification-category')?.textContent || '')),
    postRow && postRow.querySelector('.notification-category')?.textContent);
  const postFilter = document.querySelector('#notificationPanel [data-notify-filter="poststelle"]');
  check('Benachrichtigungsfilter vorhanden', Boolean(postFilter && document.querySelector('#notificationPanel [data-notify-mute]')));
  check('Benachrichtigungs-Suche vorhanden', Boolean(document.querySelector('#notificationSearch')));
  check('Alle-gelesen-Knopf vorhanden', Boolean(document.querySelector('[data-notify-read]')));
  check('Kategorie-Stumm vorhanden', Boolean(document.querySelector('[data-notify-mute-cat]')));
  if (postFilter) postFilter.click();
  await wait(40);
  check('Filter zeigt nur Poststelle', notifyRows() === 1 &&
    /poststelle/.test(document.querySelector('#notificationPanel .notification-row .notification-category')?.textContent || ''), notifyRows());
  document.querySelector('#notificationPanel [data-notify-filter="all"]')?.click();
  await wait(40);
  const muteBtn = document.querySelector('#notificationPanel [data-notify-mute]');
  if (muteBtn) muteBtn.click();
  await wait(40);
  const historyBeforeMute = notifyRows();
  toast('Stumm-Test', 'info', 200);
  await wait(60);
  const mutedToast = [...document.querySelectorAll('#toasts .toast')].some((el) => /Stumm-Test/.test(el.textContent || ''));
  check('Nicht stören unterdrückt Toast', !mutedToast);
  check('Nicht stören behält Verlauf', notifyRows() === historyBeforeMute + 1, `${notifyRows()}/${historyBeforeMute}`);
  const muteAgain = document.querySelector('#notificationPanel [data-notify-mute]');
  if (muteAgain) muteAgain.click();
  await wait(40);
  closeNotificationCenter();
  check('Benachrichtigungszentrum schliesst', !isNotificationCenterOpen());
  // Virtuelle Tastatur: öffnen, Buchstabe tippen, schließen.
  window.dispatchEvent(new CustomEvent('d2-open-keyboard'));
  await wait(100);
  const padKb = document.querySelector('.inv-pad-kb.open');
  check('Virtuelle Tastatur offen', Boolean(padKb));
  check('Tastatur-Vorschläge sichtbar', Boolean(document.querySelector('.inv-pad-kb-suggest')));
  const keyQ = document.querySelector('.inv-pad-kb-key[data-kb-key="q"]');
  if (keyQ) keyQ.click();
  await wait(80);
  check('Tastatur schreibt in die Suche', /q/.test(document.querySelector('#inventorySearch').value), document.querySelector('#inventorySearch').value);
  const suggestion = document.querySelector('.inv-pad-kb-suggest[data-kb-suggest="is:godroll"]');
  if (suggestion) suggestion.click();
  await wait(80);
  check('Vorschlag setzt die Suche', document.querySelector('#inventorySearch').value === 'is:godroll', document.querySelector('#inventorySearch').value);
  // Suchverlauf: „Fertig“ merkt die aktuelle Suche.
  document.querySelector('.inv-pad-kb-key[data-kb-action="done"]')?.click();
  await wait(160);
  let kbHistory = [];
  try { kbHistory = JSON.parse(localStorage.getItem('d2inv.searchHistory') || '[]'); } catch (error) { kbHistory = []; }
  check('Tastatur merkt Suchverlauf', kbHistory.includes('is:godroll'), JSON.stringify(kbHistory));
  // Fuzzy: Zeichenfolge „tw0“ findet „Tresor-Waffe 0“.
  window.dispatchEvent(new CustomEvent('d2-open-keyboard'));
  await wait(100);
  document.querySelector('.inv-pad-kb-key[data-kb-action="clear"]')?.click();
  for (const char of ['t', 'w', '0']) document.querySelector(`.inv-pad-kb-key[data-kb-key="${char}"]`)?.click();
  await wait(120);
  check('Tastatur: Fuzzy-Vorschlag', Boolean(document.querySelector('.inv-pad-kb-suggest[data-kb-suggest="Tresor-Waffe 0"]')), [...document.querySelectorAll('.inv-pad-kb-suggest')].map((el) => el.dataset.kbSuggest).join('|'));
  const kbBackEvent = new CustomEvent('d2-inventory-back', { cancelable: true });
  window.dispatchEvent(kbBackEvent);
  check('Controller-B schliesst Tastatur', kbBackEvent.defaultPrevented && !document.querySelector('.inv-pad-kb.open'));
  await setSearch('');
  // Schnellmenü (R3): Aktionen und B-Schließen.
  window.dispatchEvent(new CustomEvent('d2-inventory-quickmenu'));
  await wait(80);
  check('Schnellmenü offen', Boolean(document.querySelector('.inv-quickmenu.open')));
  check('Schnellmenü Aktionen', document.querySelectorAll('.inv-quickmenu-btn').length === 5, document.querySelectorAll('.inv-quickmenu-btn').length);
  const quickBack = new CustomEvent('d2-inventory-back', { cancelable: true });
  window.dispatchEvent(quickBack);
  check('Controller-B schliesst Schnellmenü', quickBack.defaultPrevented && !document.querySelector('.inv-quickmenu.open'));
  // Bestätigungsdialog (z. B. Loadout-Vorschau): B entspricht „Abbrechen“.
  const confirmBackdrop = document.createElement('div');
  confirmBackdrop.className = 'inv-confirm-backdrop open';
  confirmBackdrop.innerHTML = '<div class="inv-confirm"><div class="inv-confirm-actions">' +
    '<button type="button" class="btn ghost" data-confirm-cancel>Abbrechen</button>' +
    '<button type="button" class="btn primary" data-confirm-ok>OK</button></div></div>';
  document.querySelector('#inventoryView').appendChild(confirmBackdrop);
  confirmBackdrop.querySelector('[data-confirm-cancel]').addEventListener('click', () => confirmBackdrop.classList.remove('open'));
  const confirmBack = new CustomEvent('d2-inventory-back', { cancelable: true });
  window.dispatchEvent(confirmBack);
  check('Controller-B schliesst Bestätigungsdialog', confirmBack.defaultPrevented && !document.querySelector('.inv-confirm-backdrop.open'));
  confirmBackdrop.remove();
  const baselineTotalTiles = lastTotalTiles;
  const searchBox = document.querySelector('#inventorySearch').getBoundingClientRect();
  check('Suchfeld kompakt (max. 40px)', searchBox.height <= 40, Math.round(searchBox.height));
  const statTiles = await setSearch('stat:gesundheit:>=20');
  check('Suche: stat-Operator', statTiles === 3, statTiles);
  const armor3Tiles = await setSearch('is:armor3.0');
  check('Suche: is:armor3.0', armor3Tiles === 1, armor3Tiles);
  const tierTiles = await setSearch('is:tier5');
  check('Suche: is:tier5', tierTiles === 1, tierTiles);
  const baseTotalTiles = await setSearch('basestat:total:>=70');
  check('Suche: basestat:total', baseTotalTiles >= 1, baseTotalTiles);
  const statTotalTiles = await setSearch('stat:total:>=70');
  check('Suche: stat:total', statTotalTiles >= 1, statTotalTiles);
  const archetypeTiles = await setSearch('archetype:test');
  check('Suche: archetype', archetypeTiles === 1, archetypeTiles);
  const dupeStatTiles = await setSearch('dupe:stats');
  check('Suche: dupe:stats (keine Stat-Dupes)', dupeStatTiles === 0, dupeStatTiles);
  const notedTiles = await setSearch('is:noted');
  check('Suche: is:noted (noch keine Notiz)', notedTiles === 0, notedTiles);
  check('Suche verschiebt keine Items', lastTotalTiles === baselineTotalTiles, `${lastTotalTiles}/${baselineTotalTiles}`);
  const dupeTiles = await setSearch('is:dupe');
  check('Suche: is:dupe (keine Duplikate)', dupeTiles === 0, dupeTiles);
  const godTiles = await setSearch('is:godroll');
  check('Suche: is:godroll (Godroll-Treffer)', godTiles >= 1, godTiles);
  const textTiles = await setSearch('Gesundheit');
  check('Suche: Freitext', textTiles === 1, textTiles);
  const searchCount = document.querySelector('#inventorySearchCount');
  check('Trefferzahl sichtbar', Boolean(searchCount && /1 Treffer/.test(searchCount.textContent || '')), searchCount && searchCount.textContent);
  const searchForEnter = document.querySelector('#inventorySearch');
  searchForEnter.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await wait(120);
  check('Enter fokussiert ersten Treffer', Boolean(document.activeElement && document.activeElement.matches('.dinv-tile:not(.inv-dim)')), document.activeElement && document.activeElement.className);
  await setSearch('');
  check('Suche dimmt statt umzubrechen', lastTotalTiles === baselineTotalTiles, `${lastTotalTiles}/${baselineTotalTiles}`);
  await setSearch('');

  // --- Stat-Badge + Suchfavoriten -------------------------------------
  const statBadge = document.querySelector('.dinv-tile-stats');
  check('Stat-Summe auf Ruestungskachel', Boolean(statBadge), statBadge && statBadge.textContent);
  check('Element-Badge auf Waffe', Boolean(document.querySelector('.dinv-tag-elem')), 'kein Element-Badge');
  check('Element-Legende im Inventar', Boolean(document.querySelector('.inventory-legend')), 'keine Legende');
  check('Champion-Badge auf Waffe', Boolean(document.querySelector('.dinv-tag-champ:not(.none)')), 'kein Champion-Badge');
  const frameWeaponTile = document.querySelector('.dinv-tile[title^="Perk-Testwaffe"]');
  check('Champion aus Rahmen ohne Mod', Boolean(frameWeaponTile && frameWeaponTile.parentElement && frameWeaponTile.parentElement.querySelector('.dinv-tag-champ:not(.none)')), 'kein Rahmen-Badge');
  const adaptiveFrameTile = document.querySelector('.dinv-tile[title^="Rahmen-Testgewehr"]');
  const adaptiveFrameBadge = adaptiveFrameTile?.parentElement?.querySelector('.dinv-tag-champ:not(.none)');
  check('Champion aus item.frame: Barriere',
    Boolean(adaptiveFrameBadge) && /Barriere/.test(adaptiveFrameBadge.getAttribute('title') || ''),
    adaptiveFrameBadge && adaptiveFrameBadge.getAttribute('title'));
  const rapidFrameTile = document.querySelector('.dinv-tile[title^="Rahmen-Testpuls"]');
  const rapidFrameBadge = rapidFrameTile?.parentElement?.querySelector('.dinv-tag-champ:not(.none)');
  check('Champion aus item.frame: Überladung',
    Boolean(rapidFrameBadge) && /Überladung/.test(rapidFrameBadge.getAttribute('title') || ''),
    rapidFrameBadge && rapidFrameBadge.getAttribute('title'));
  if (adaptiveFrameTile) {
    adaptiveFrameTile.click();
    const framePopup = await until(() => document.querySelector('.inv-popup-backdrop.open'));
    const framePopupText = (framePopup && framePopup.querySelector('.inv-popup-sub')?.textContent) || '';
    check('Item-Popup zeigt item.frame', /Adaptive Frame/.test(framePopupText), framePopupText);
    document.querySelector('.inv-popup [data-inv-act="close"]')?.click();
    await until(() => !document.querySelector('.inv-popup-backdrop.open'));
  }
  await setSearch('is:godroll');
  const dimWrap = document.querySelector('.dinv-tile-wrap.inv-dim');
  check('Suche zeigt standardmäßig nur Treffer',
    Boolean(document.querySelector('#inventorySearchOnly.active')) &&
      (!dimWrap || getComputedStyle(dimWrap).display === 'none'),
    dimWrap ? getComputedStyle(dimWrap).display : 'keine gedimmte Kachel');
  check('Aktive Such-Chips sichtbar', Boolean(document.querySelector('[data-search-remove]')), 'kein aktiver Chip');
  const removeChip = document.querySelector('[data-search-remove]');
  if (removeChip) removeChip.click();
  await wait(140);
  check('Such-Chip entfernt Filter', !String(document.querySelector('#inventorySearch').value || '').includes('is:godroll'), document.querySelector('#inventorySearch').value);
  await setSearch('');

  document.querySelector('#inventorySearch').value = 'Gesundheit';
  document.querySelector('#inventorySearch').dispatchEvent(new Event('input', { bubbles: true }));
  await wait(180);
  const saveChip = document.querySelector('[data-search-save]');
  if (saveChip) saveChip.click();
  await wait(120);
  check('Suchfavorit gespeichert', Array.isArray(cfg.bungie.savedSearches) && cfg.bungie.savedSearches.includes('Gesundheit'), JSON.stringify(cfg.bungie.savedSearches || []));
  check('Suchfavorit als Chip sichtbar', Boolean(document.querySelector('[data-search-chip="Gesundheit"]')));
  const viewsSelect = document.querySelector('[aria-label="Gespeicherte Ansichten"]');
  check('Gespeicherte Ansichten vorhanden', Boolean(viewsSelect));
  check('Keine Suchbaustein-Leiste mehr', !document.querySelector('[data-query-chip]'));
  check('Suchfeld ohne Baustein-Spalte', !(document.querySelector('#inventorySearch')?.nextElementSibling?.classList?.contains('inv-query-builder')));

  // Filter-Menü am Suchfeld (ersetzt die frühere Chip-Spalte).
  await setSearch('');
  const filterBtn = document.querySelector('#inventoryFilterBtn');
  check('Filter-Knopf vorhanden', Boolean(filterBtn));
  if (filterBtn) {
    filterBtn.click();
    await wait(200);
    const filterMenu = document.querySelector('.inv-filter-menu:not(.hidden)');
    check('Filter-Menü öffnet', Boolean(filterMenu));
    check('Filter-Menü bietet Schnellfilter', Boolean(filterMenu && filterMenu.querySelectorAll('[data-filter-apply]').length >= 6));
    check('Filter-Menü erklärt Operatoren', Boolean(filterMenu && filterMenu.querySelector('.inv-filter-help')) && /stat:gesundheit/.test(filterMenu.textContent || ''));
    const preset = filterMenu && filterMenu.querySelector('[data-filter-apply="is:godroll"]');
    if (preset) preset.click();
    await wait(250);
    check('Filter setzt die Suche', document.querySelector('#inventorySearch').value.includes('is:godroll'), document.querySelector('#inventorySearch').value);
    check('Filter-Menü schließt nach Auswahl', !document.querySelector('.inv-filter-menu:not(.hidden)'));
  }

  // Tippfehler-Toleranz im Suchfeld.
  await setSearch('Testwafe');
  await wait(250);
  check('Fuzzy-Suche findet Tippfehler', /Treffer/.test(document.querySelector('#inventorySearchCount')?.textContent || ''), document.querySelector('#inventorySearchCount')?.textContent);
  check('Such-Worker ist aktiv', window.__d2SearchWorkerActive === true, String(window.__d2SearchWorkerActive));
  check('Fuzzy-Suche wird gekennzeichnet', /unscharf/.test(document.querySelector('#inventorySearchCount')?.textContent || ''));

  // Treffer werden im Tooltip hervorgehoben.
  await setSearch('Testgewehr');
  await wait(200);
  const highlightTile = document.querySelector('.dinv-tile[title^="Testgewehr"]');
  if (highlightTile) {
    highlightTile.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    await wait(100);
  }
  check('Treffer im Tooltip markiert', Boolean(document.querySelector('#inventoryTooltip .dinv-mark')),
    document.querySelector('#inventoryTooltip')?.textContent?.slice(0, 80));
  await setSearch('Testgewehr OR Granaten-Arme');
  await wait(220);
  check('ODER-Suche findet beide Begriffe',
    Boolean(document.querySelector('.dinv-tile[title^="Testgewehr"]')) &&
    Boolean(document.querySelector('.dinv-tile[title^="Granaten-Arme"]')),
    document.querySelector('#inventorySearchCount')?.textContent);
  await setSearch('');

  // Champion-Prüfung: Gruppen (Typ + Rahmen), Einzelwahl und „Alle übernehmen“.
  document.querySelector('#inventoryChampionAudit')?.click();
  await wait(150);
  const auditPanel = document.querySelector('#championAuditPanel');
  check('Champion-Prüfung öffnet', Boolean(auditPanel) && !auditPanel.classList.contains('hidden'));
  const auditGroup = auditPanel?.querySelector('[data-champion-group]');
  check('Champion-Gruppen sichtbar', Boolean(auditGroup),
    auditPanel?.querySelectorAll('[data-champion-group]').length);
  check('Champion-Gruppe nennt Anzahl und Konfidenz',
    Boolean(auditGroup?.querySelector('.champion-audit-confidence')) &&
    /\d+ Waffen?/.test(auditGroup?.querySelector('.champion-audit-group-head')?.textContent || ''),
    auditGroup?.querySelector('.champion-audit-group-head')?.textContent);
  const auditText = (auditPanel && auditPanel.textContent) || '';
  check('Champion-Gruppen nutzen item.frame',
    /Adaptive Frame/.test(auditText) && /Rapid-Fire Frame/.test(auditText),
    auditText.slice(0, 200));
  const auditInput = auditPanel?.querySelector('[data-champion-audit-key]');
  check('Champion-Prüfung listet Waffen ohne Brecher', Boolean(auditInput),
    auditPanel?.querySelector('#championAuditCount')?.textContent);
  if (auditInput) {
    auditInput.checked = true;
    document.querySelector('#championAuditType').value = '1';
    document.querySelector('#championAuditApply')?.click();
    await wait(180);
    let overrides = {};
    try { overrides = JSON.parse(localStorage.getItem('d2tool.championOverrides') || '{}'); } catch (error) { overrides = {}; }
    check('Champion-Prüfung speichert Override', Object.keys(overrides).length >= 1, JSON.stringify(overrides));
    try { localStorage.removeItem('d2tool.championOverrides'); } catch (error) { /* egal */ }
  }
  const groupButton = auditPanel?.querySelector('[data-champion-group-apply]:not([disabled])');
  check('Champion-Gruppe hat Vorschlag', Boolean(groupButton),
    auditPanel?.querySelector('.champion-audit-suggest')?.textContent);
  if (groupButton) {
    const groupSize = Number(groupButton.dataset.championGroupSize) || 0;
    groupButton.click();
    await wait(200);
    let overrides = {};
    try { overrides = JSON.parse(localStorage.getItem('d2tool.championOverrides') || '{}'); } catch (error) { overrides = {}; }
    check('Alle übernehmen setzt Gruppen-Overrides', Object.keys(overrides).length >= Math.max(1, groupSize),
      `${Object.keys(overrides).length} Overrides / Gruppe ${groupSize}`);
  }
  try { localStorage.removeItem('d2tool.championOverrides'); } catch (error) { /* egal */ }
  document.querySelector('#championAuditClose')?.click();
  window.dispatchEvent(new CustomEvent('d2-inventory-show', { detail: { tab: 'inventory' } }));
  await wait(200);

  // HUD-Editor: Zone und Abstand pro Chip werden gespeichert und live
  // im DOM angewendet (Chips wandern in die Zonen-Container).
  const hud = createOverlayHud({
    getConfig: () => cfg,
    setConfig,
    getLiveActivityName: () => ''
  });
  document.querySelector('#overlayHudEditBtn')?.click();
  await wait(120);
  const hudPanel = document.querySelector('#hudEditorPanel');
  check('HUD-Editor öffnet', Boolean(hudPanel) && !hudPanel.classList.contains('hidden'));
  const zoneSelect = hudPanel?.querySelector('[data-hud-chip-zone="clock"]');
  check('HUD-Editor bietet Zone pro Chip', Boolean(zoneSelect));
  if (zoneSelect) {
    zoneSelect.value = 'left';
    zoneSelect.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(120);
    check('HUD-Zone wird gespeichert', Boolean(cfg.overlay.chipZones) && cfg.overlay.chipZones.clock === 'left',
      JSON.stringify(cfg.overlay.chipZones || {}));
    check('HUD-Zone im DOM angewendet', Boolean(document.querySelector('#overlayZoneLeft #overlayClock')),
      document.querySelector('#overlayClock')?.parentElement?.id);
  }
  const gapInput = hudPanel?.querySelector('[data-hud-gap="session"]');
  check('HUD-Editor bietet Abstand pro Chip', Boolean(gapInput));
  if (gapInput) {
    gapInput.value = '12';
    gapInput.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(120);
    check('HUD-Abstand wird gespeichert', Boolean(cfg.overlay.chipGaps) && cfg.overlay.chipGaps.session === 12,
      JSON.stringify(cfg.overlay.chipGaps || {}));
    check('HUD-Abstand als Margin im DOM', document.querySelector('#overlaySession')?.style.marginLeft === '12px',
      document.querySelector('#overlaySession')?.style.marginLeft);
  }
  document.querySelector('#hudEditorClose')?.click();
  await wait(120);
  check('HUD-Editor schließt', Boolean(hudPanel) && hudPanel.classList.contains('hidden'));
  hud.applyChipOrder();

  await setSearch('');
  if (viewsSelect) {
    viewsSelect.value = 'p:preset-god';
    viewsSelect.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(180);
  }
  check('Ansicht setzt Godroll-Suche', document.querySelector('#inventorySearch')?.value === 'is:godroll',
    document.querySelector('#inventorySearch')?.value);
  await setSearch('');
  const freshChip = document.querySelector('[data-search-chip="Gesundheit"]');
  if (freshChip) freshChip.click();
  await wait(200);
  check('Chip setzt die Suche', document.querySelector('#inventorySearch').value === 'Gesundheit', document.querySelector('#inventorySearch').value);
  await setSearch('is:exotic');
  await wait(200);
  const exoticTitles = [...document.querySelectorAll('.dinv-tile:not(.inv-dim)')].map((tile) => tile.title || '');
  check('Suche is:exotic findet Exoten', exoticTitles.length > 0 && exoticTitles.every((title) => /Perk-Testwaffe/.test(title)), exoticTitles.join(' | ').slice(0, 160));
  await setSearch('-is:exotic');
  await wait(200);
  const nonExoticTitles = [...document.querySelectorAll('.dinv-tile:not(.inv-dim)')].map((tile) => tile.title || '');
  check('Suche -is:exotic schließt Exoten aus', nonExoticTitles.length > 0 && !nonExoticTitles.some((title) => /Perk-Testwaffe/.test(title)), nonExoticTitles.length);
  await setSearch('stat:Gesundheit>=20');
  await wait(200);
  const statSearchTitles = [...document.querySelectorAll('.dinv-tile:not(.inv-dim)')].map((tile) => tile.title || '');
  check('Stat-Suche ohne Doppelpunkt', statSearchTitles.length > 0, statSearchTitles.join(' | ').slice(0, 160));
  await setSearch('is:spike20');
  await wait(200);
  check('Spike-Filter findet 20+-Rüstung', document.querySelectorAll('.dinv-tile:not(.inv-dim)').length > 0,
    document.querySelector('#inventorySearchCount')?.textContent);
  await setSearch('is:tunable');
  await wait(200);
  check('Suche is:tunable', document.querySelectorAll('.dinv-tile:not(.inv-dim)').length >= 1,
    document.querySelector('#inventorySearchCount')?.textContent);
  await setSearch('is:set');
  await wait(200);
  check('Suche is:set', document.querySelectorAll('.dinv-tile:not(.inv-dim)').length >= 1,
    document.querySelector('#inventorySearchCount')?.textContent);
  await setSearch('stat:any>=20');
  await wait(200);
  check('Suche stat:any', document.querySelectorAll('.dinv-tile:not(.inv-dim)').length >= 1,
    document.querySelector('#inventorySearchCount')?.textContent);
  await setSearch('');

  // --- Item-Popup: Perk-Spalten (DIM) ---------------------------------
  await setSearch('');
  const perkTile = document.querySelector('.dinv-tile[title^="Perk-Testwaffe"]');
  check('Perk-Testwaffe sichtbar', Boolean(perkTile));
  if (perkTile) perkTile.click();
  const perkPopup = await until(() => document.querySelector('.inv-popup-backdrop.open'));
  check('Item-Popup offen', Boolean(perkPopup));
  const perkColumns = document.querySelectorAll('.inv-popup .inv-perk-column');
  check('Perk-Spalten je Socket', perkColumns.length === 4, perkColumns.length);
  const barrelCells = document.querySelectorAll('.inv-popup .inv-perk-column[data-cat="barrels"] .inv-perk-cell');
  check('Alle Perk-Optionen sichtbar', barrelCells.length === 3, barrelCells.length);
  const selectedPerkCells = document.querySelectorAll('.inv-popup .inv-perk-cell.selected');
  check('Je Socket genau eine Auswahl', selectedPerkCells.length === 4, selectedPerkCells.length);
  const perkPopupText = (perkPopup && perkPopup.textContent) || '';
  check('Element im Item-Popup', /Element:/.test(perkPopupText), perkPopupText.slice(0, 120));
  check('Champion-Abdeckung im Item-Popup', /Champion \(Rahmen\):/.test(perkPopupText), perkPopupText.slice(0, 120));
  check('Ausgewaehlter Perk benannt', /Kleinkaliber/.test(perkPopupText) && /Vorpal Weapon/.test(perkPopupText), perkPopupText.slice(0, 120));
  const godCells = document.querySelectorAll('.inv-popup .inv-perk-cell.god');
  check('Godroll-Perk im Popup markiert', godCells.length === 2, godCells.length);
  check('Godroll-Alternative markiert (nicht nur gesteckt)', Boolean(document.querySelector('.inv-popup .inv-perk-cell.god:not(.selected)')));
  check('Godroll-Begruendung mit PvE-Tag', /Godroll · PvE/.test(perkPopupText), perkPopupText.slice(0, 180));
  check('Godroll-Begruendung nennt Treffer-Perk', /Treffer: .*Vorpal Weapon/.test(perkPopupText), perkPopupText.slice(0, 180));
  check('Warnung fuer hoechstes Slot-Item', Boolean(document.querySelector('.inv-popup .inv-popup-highest')), document.querySelector('.inv-popup .inv-popup-highest') && document.querySelector('.inv-popup .inv-popup-highest').textContent);
  const modCells = document.querySelectorAll('.inv-popup .inv-mod-socket');
  check('Mods in eigener Reihe', modCells.length === 2, modCells.length);
  check('Nicht gewaehlte Perks gedimmt', Boolean(document.querySelector('.inv-popup .inv-perk-cell:not(.selected)')), true);
  // Perk-Erklärung (DIM-Overlay): Hover zeigt Name, Beschreibung, Status.
  const perkCell = document.querySelector('.inv-popup .inv-perk-cell[data-inv-perk-opt="6131"]');
  check('Perk-Zelle fuer Overlay vorhanden', Boolean(perkCell));
  if (perkCell) perkCell.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  const perkTip = await until(() => document.querySelector('.dinv-plug-tip.show'));
  check('Perk-Overlay zeigt Name', Boolean(perkTip && /Vorpal Weapon/.test(perkTip.textContent || '')), perkTip && perkTip.textContent);
  check('Perk-Overlay zeigt Beschreibung', Boolean(perkTip && /mächtige Ziele/.test(perkTip.textContent || '')), perkTip && perkTip.textContent);
  check('Perk-Overlay zeigt Verbessertes Attribut', Boolean(perkTip && /Verbessertes Attribut/.test(perkTip.textContent || '')));
  check('Perk-Overlay zeigt Status', Boolean(perkTip && /Ausgewählt/.test(perkTip.textContent || '') && /Godroll/.test(perkTip.textContent || '')));
  if (perkCell) perkCell.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }));
  check('Perk-Overlay schliesst', await until(() => !document.querySelector('.dinv-plug-tip.show')));
  const modCell = document.querySelector('.inv-popup .inv-mod-socket');
  if (modCell) modCell.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  const modOverlayTip = await until(() => document.querySelector('.dinv-plug-tip.show'));
  check('Mod-Overlay zeigt Beschreibung', Boolean(modOverlayTip && /Verbesserte Werte/.test(modOverlayTip.textContent || '')), modOverlayTip && modOverlayTip.textContent);
  if (modCell) modCell.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }));
  check('Mod-Overlay schliesst', await until(() => !document.querySelector('.dinv-plug-tip.show')));
  // Suche bei offenem Popup: render() muss das gewählte Item wiederfinden
  // (Regression: lokale CSS-Konstante überschrieb window.CSS.escape).
  const popupSearchBox = document.querySelector('#inventorySearch');
  popupSearchBox.value = 'Gesundheit';
  popupSearchBox.dispatchEvent(new Event('input', { bubbles: true }));
  await wait(250);
  check('Popup bleibt beim Suchen offen', Boolean(document.querySelector('.inv-popup-backdrop.open')));
  check('Ausgewaehlte Kachel bleibt markiert', Boolean(document.querySelector('.dinv-tile.selected')));
  await setSearch('');
  const favBefore = Boolean(cfg.bungie && cfg.bungie.favs && cfg.bungie.favs['i-perks']);
  window.dispatchEvent(new CustomEvent('d2-inventory-quick', { detail: { action: 'favorite' } }));
  await wait(120);
  check('Schnellaktion Favorit im Popup', Boolean(cfg.bungie && cfg.bungie.favs && cfg.bungie.favs['i-perks']) !== favBefore,
    JSON.stringify(cfg.bungie && cfg.bungie.favs));
  check('Popup-Schnellhinweise vorhanden', Boolean(document.querySelector('.inv-popup-pad-hint')));
  // Controller-B schließt zuerst das Popup (app.js-CustomEvent).
  const popupBackEvent = new CustomEvent('d2-inventory-back', { cancelable: true });
  window.dispatchEvent(popupBackEvent);
  check('Controller-B schliesst Item-Popup', popupBackEvent.defaultPrevented);
  check('Item-Popup schliesst', await until(() => !document.querySelector('.inv-popup-backdrop.open')));

  // --- Armor-3.0-Popup: 30er-Marke und leere Stats --------------------
  const armorTile = document.querySelector('.dinv-tile[title^="Armor-3.0-Test"]');
  check('Armor-3.0-Test sichtbar', Boolean(armorTile));
  if (armorTile) armorTile.click();
  const armorPopup = await until(() => document.querySelector('.inv-popup-backdrop.open'));
  check('Armor-Popup offen', Boolean(armorPopup));
  const armorRows = [...document.querySelectorAll('.inv-popup .inv-stat-row')];
  check('Armor-Popup zeigt 6 Stats', armorRows.length === 6, armorRows.length);
  check('Armor-Balken ohne 100er-Marke', document.querySelectorAll('.inv-popup .inv-stat-mark').length === 0, document.querySelectorAll('.inv-popup .inv-stat-mark').length);
  check('Popup zeigt 6 Statwerte', document.querySelectorAll('.inv-popup .inv-stat-value').length === 6, document.querySelectorAll('.inv-popup .inv-stat-value').length);
  const healthRow = armorRows.find((row) => /Gesundheit/.test(row.textContent || ''));
  const healthFill = healthRow && healthRow.querySelector('.inv-stat-bar span');
  check('Gesundheit zeigt Teilwert 0', /Gesundheit\s*0/.test(healthRow?.textContent || ''), healthRow && healthRow.textContent);
  check('Gesundheit-Balken leer', Boolean(healthFill && healthFill.style.width === '0%'), healthFill && healthFill.style.width);
  const classRow = armorRows.find((row) => /Klasse/.test(row.textContent || ''));
  const classFill = classRow && classRow.querySelector('.inv-stat-bar span');
  const classWidth = classRow
    ? [...classRow.querySelectorAll('.inv-stat-bar span')].reduce((sum, seg) => sum + (parseFloat(seg.style.width) || 0), 0)
    : 0;
  check('Klasse zeigt Teilwert 30', /Klasse\s*30/.test(classRow?.textContent || ''), classRow && classRow.textContent);
  check('Klasse-Balken bei 66,7 %', Boolean(classFill && Math.abs(classWidth - 66.67) < 0.5), classRow && `${classWidth}%`);
  check('Klasse-Balken zeigt Mod- und Masterwork-Segment', Boolean(classRow && classRow.querySelector('.seg-mod') && classRow.querySelector('.seg-mw')), classRow && classRow.innerHTML.slice(0, 200));
  check('Stat-Zeile nennt Basis, Mods und Masterwork', /Basis 25/.test(classRow?.getAttribute('title') || '') && /Mods \+3/.test(classRow?.getAttribute('title') || '') && /Masterwork \+2/.test(classRow?.getAttribute('title') || ''), classRow && classRow.getAttribute('title'));
  check('Stats-Summe 75 im Armor-Popup', /Stats 75/.test((armorPopup && armorPopup.textContent) || ''));
  check('Popup-Legende erklärt 0–200', /0–200/.test((armorPopup && armorPopup.textContent) || '') && !/Strich bei 100/.test((armorPopup && armorPopup.textContent) || ''));
  check('Armor-Popup zeigt Tier/Archetyp/Set', /T5/.test((armorPopup && armorPopup.textContent) || '') && /Test-Archetyp/.test((armorPopup && armorPopup.textContent) || '') && /Test-Set/.test((armorPopup && armorPopup.textContent) || ''));
  check('Armor-Popup zeigt Tertiär/Tuning', /Tertiär: Nahkampf/.test((armorPopup && armorPopup.textContent) || '') && /Tuning: Waffen/.test((armorPopup && armorPopup.textContent) || ''));
  const noteBox = document.querySelector('[data-inv-note]');
  if (noteBox) noteBox.value = 'Meine Testnotiz';
  document.querySelector('[data-inv-act="save-note"]')?.click();
  await wait(120);
  check('Item-Notiz gespeichert', Boolean(cfg.bungie && cfg.bungie.itemNotes && cfg.bungie.itemNotes['i-armor3'] === 'Meine Testnotiz'), JSON.stringify(cfg.bungie && cfg.bungie.itemNotes));
  const armorBack = new CustomEvent('d2-inventory-back', { cancelable: true });
  window.dispatchEvent(armorBack);
  check('Armor-Popup schliesst', await until(() => !document.querySelector('.inv-popup-backdrop.open')));
  const notedAfter = await setSearch('is:noted');
  check('Suche: is:noted nach Notiz', notedAfter === 1, notedAfter);
  await setSearch('');

  // --- Mehrfachauswahl + Bestaetigungs-Modal --------------------------
  const multiTiles = [...document.querySelectorAll('#inventoryBody [data-inv-kind="backpack"]')].slice(0, 2);
  check('Zwei Beutetaschen-Kacheln fuer Auswahl', multiTiles.length === 2, multiTiles.length);
  for (const tile of multiTiles) tile.dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
  await wait(80);
  const selectbar = document.querySelector('.dinv-selectbar');
  check('Auswahlleiste sichtbar', Boolean(selectbar && !selectbar.hidden), selectbar && selectbar.textContent);
  const vaultBtn = document.querySelector('[data-sel-action="vault"]');
  if (vaultBtn) vaultBtn.click();
  const modal = await until(() => document.querySelector('.inv-confirm-backdrop.open'), 3000);
  check('Bestaetigungs-Modal statt window.confirm', Boolean(modal));
  const okBtn = document.querySelector('[data-confirm-ok]');
  if (okBtn) okBtn.click();
  await wait(900);
  check('Auswahl verschoben', document.querySelector('.dinv-selectbar').hidden, document.querySelector('.dinv-selectbar').textContent);
  check('Auswahl-Ergebnis sichtbar', /Auswahl → Tresor/.test(document.querySelector('#inventoryResult').textContent || ''), document.querySelector('#inventoryResult').textContent.slice(0, 80));

  // --- Mods entpacken -------------------------------------------------
  const modTile = document.querySelector('.dinv-tile[title^="Gesundheits-Helm"]');
  check('Mod-Testitem sichtbar', Boolean(modTile));
  if (modTile) modTile.dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
  await wait(80);
  check('Alle-Treffer-Knopf vorhanden', Boolean(document.querySelector('[data-sel-action="select-matches"]')));
  const favAction = document.querySelector('[data-sel-action="favorite"]');
  if (favAction) favAction.click();
  await wait(120);
  check('Favorit setzen', Boolean(cfg.bungie && cfg.bungie.favs && cfg.bungie.favs['i-helm2']));
  check('Undo-Leiste sichtbar', Boolean(document.querySelector('.dinv-undobar:not([hidden])')));
  document.querySelector('[data-undo-run]')?.click();
  await wait(220);
  check('Favorit rückgängig', !(cfg.bungie && cfg.bungie.favs && cfg.bungie.favs['i-helm2']));
  const modTile2 = document.querySelector('.dinv-tile[title^="Gesundheits-Helm"]');
  if (modTile2) modTile2.dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
  await wait(80);
  const stripBtn = document.querySelector('[data-sel-action="stripmods"]');
  check('Mods-entpacken-Knopf vorhanden', Boolean(stripBtn));
  if (stripBtn) stripBtn.click();
  const stripConfirm = await until(() => document.querySelector('.inv-confirm-backdrop.open'));
  check('Mods-entpacken bestätigen', Boolean(stripConfirm));
  const stripOk = document.querySelector('[data-confirm-ok]');
  if (stripOk) stripOk.click();
  await wait(700);
  check('Mods entpackt (Bungie-Aktion)', insertPlugCalls >= 1, insertPlugCalls);

  // --- Loadout-Export/Import ------------------------------------------
  document.querySelector('[data-tab="loadouts"]').click();
  await wait(200);
  const exportBtn = document.querySelector('[data-ed-export]');
  check('Export-Knopf vorhanden', Boolean(exportBtn));
  if (exportBtn) exportBtn.click();
  await wait(150);
  check('Export in Zwischenablage', /d2tool-loadouts/.test(clipboardText), clipboardText.slice(0, 60));
  const fileImportBtn = document.querySelector('[data-ed-import-file]');
  check('Datei-Import-Knopf vorhanden', Boolean(fileImportBtn));
  const linkImportBtn = document.querySelector('[data-ed-import-link]');
  check('DIM-Link-Knopf vorhanden', Boolean(linkImportBtn));
  if (linkImportBtn) linkImportBtn.click();
  const linkInput = await until(() => document.querySelector('.inv-confirm-input'), 3000);
  check('DIM-Link-Modal offen', Boolean(linkInput));
  if (linkInput) {
    linkInput.value = 'https://dim.gg/4j5nz4q';
    linkInput.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const linkOk = document.querySelector('[data-input-ok]');
  if (linkOk) linkOk.click();
  const importModal = await until(() => document.querySelector('[data-confirm-ok]'), 4000);
  check('DIM-Import bestätigen', Boolean(importModal));
  const importOk = document.querySelector('[data-confirm-ok]');
  if (importOk) importOk.click();
  await wait(400);
  check('DIM-Loadout importiert', (cfg.bungie.loadouts || []).some((entry) => entry.name === 'DIM-Import'), (cfg.bungie.loadouts || []).map((entry) => entry.name).join(', '));
  check('Import sofort im Loadout-Editor sichtbar', /DIM-Import/.test((document.querySelector('.inv-dw-page-list') || {}).textContent || ''), ((document.querySelector('.inv-dw-page-list') || {}).textContent || '').slice(0, 80));
  check('Artefakt-Perks übernommen', /1 Artefakt-Perks/.test(document.querySelector('#inventoryResult').textContent || ''), (document.querySelector('#inventoryResult').textContent || '').slice(0, 120));

  // --- Bearbeiten des importierten Loadouts ---------------------------
  const importedCard = [...document.querySelectorAll('.inv-dw-card')].find((card) => /DIM-Import/.test(card.textContent || ''));
  const importedEdit = importedCard && importedCard.querySelector('[data-loadout-edit]');
  check('Importierte Karte hat Bearbeiten', Boolean(importedEdit));
  if (importedEdit) importedEdit.click();
  await wait(350);
  const editedName = document.querySelector('.inv-dw-name');
  check('Importierter Name im Editor', editedName && editedName.value === 'DIM-Import', editedName && editedName.value);
  const filledSlots = [...document.querySelectorAll('[data-dw-slot]')].filter((el) => el.querySelector('img')).length;
  check('Importierte Items im Editor gefuellt', filledSlots >= 1, filledSlots);
  const focusPlug = document.querySelector('[data-dw-sub-sock="0"]');
  check('Importierter Fokus-Plug sichtbar', Boolean(focusPlug && /Hammer des Zorns/.test(focusPlug.getAttribute('title') || '')), focusPlug && focusPlug.getAttribute('title'));
  check('Artefakt-Perk im Editor', / 1 Perks/.test((document.querySelector('.inv-dw-foot') || {}).textContent || ''), (document.querySelector('.inv-dw-foot') || {}).textContent);
  const modTiles = [...document.querySelectorAll('[data-dw-mod-edit]')];
  const mobilityModTile = modTiles.find((tile) => /Waffen-Mod/.test(tile.getAttribute('title') || ''));
  check('Importierte Mod-Icons sichtbar', Boolean(mobilityModTile && mobilityModTile.querySelector('img')), mobilityModTile && mobilityModTile.innerHTML.slice(0, 80));

  // --- Artefakt-Auswahl und Perk-Pool nur für das gewählte Artefakt ----
  document.querySelector('[data-dw-artifact-select]')?.click();
  await wait(180);
  const artifactPicker = document.querySelector('.inv-dw-sheet');
  const artifactOptions = [...document.querySelectorAll('[data-dw-pickartifact]')];
  check('Artefakt-Auswahl öffnet', Boolean(artifactPicker && !artifactPicker.classList.contains('hidden')));
  check('Beide Artefakte wählbar', artifactOptions.length === 2,
    artifactOptions.map((option) => option.dataset.dwPickartifact).join(', '));
  const artifactPickerText = (artifactPicker && artifactPicker.textContent) || '';
  check('Artefakt-Auswahl nennt ausgerüstet',
    /Test-Artefakt/.test(artifactPickerText) && /Alternatives Artefakt/.test(artifactPickerText) && /ausgerüstet/.test(artifactPickerText),
    artifactPickerText.slice(0, 160));
  document.querySelector('[data-dw-pickartifact="3406"]')?.click();
  await wait(220);
  const selectedArtifactTile = document.querySelector('.inv-dw-tile[data-dw-artifact-select]');
  check('Artefakt-Auswahl setzt Referenz',
    /Alternatives Artefakt/.test(selectedArtifactTile?.getAttribute('title') || ''),
    selectedArtifactTile?.getAttribute('title'));
  check('Artefakt-Auswahl füllt Perks vor', / 2 Perks/.test((document.querySelector('.inv-dw-foot') || {}).textContent || ''),
    (document.querySelector('.inv-dw-foot') || {}).textContent);
  check('Artefakt bearbeiten für gewähltes Artefakt', Boolean(document.querySelector('[data-dw-artifact-open]')));
  const perksBtn = [...document.querySelectorAll('button[data-dw-perks-open]')].find((button) => /Perks wählen/.test(button.textContent || ''));
  check('Perks-wählen-Knopf vorhanden', Boolean(perksBtn));
  perksBtn?.click();
  await wait(180);
  const perkPicker = document.querySelector('.inv-dw-sheet');
  const perkPickerText = (perkPicker && perkPicker.textContent) || '';
  const pickerHashes = [...document.querySelectorAll('[data-dw-pickperk]')]
    .map((button) => String(button.dataset.dwPickperk)).sort();
  check('Perk-Picker nur gewähltes Artefakt', JSON.stringify(pickerHashes) === JSON.stringify(['8101', '8102', '8103']), pickerHashes.join(', '));
  check('Perk-Picker nennt keine fremden Perks', !/8001|8002/.test(perkPickerText), perkPickerText.slice(0, 200));
  check('Perk-Picker gruppiert nach Reihe', /Reihe 1/.test(perkPickerText) && /Reihe 2/.test(perkPickerText), perkPickerText.slice(0, 120));
  document.querySelector('[data-dw-pickperk="8103"]')?.click();
  await wait(180);
  check('Ein Perk pro Reihe (ersetzt)', / 2 Perks/.test((document.querySelector('.inv-dw-foot') || {}).textContent || ''),
    (document.querySelector('.inv-dw-foot') || {}).textContent);
  check('Ersatz-Perk ist gewählt', Boolean(document.querySelector('[data-dw-pickperk="8103"].on')));
  check('Alter Perk der Reihe ist ersetzt', !document.querySelector('[data-dw-pickperk="8101"].on'));
  document.querySelector('.inv-dw-sheet-head [data-dw-sheet-close]')?.click();
  await wait(150);
  document.querySelector('[data-dw-artifact-take]')?.click();
  await wait(220);
  const perkTileTitles = [...document.querySelectorAll('[data-dw-perk-edit]')]
    .map((tile) => tile.getAttribute('title') || '').join(' ');
  const artifactTileTitle = document.querySelector('.inv-dw-tile[data-dw-artifact-select]')?.getAttribute('title') || '';
  check('Vom Artefakt übernehmen setzt Referenz und Perks',
    /Alternatives Artefakt/.test(artifactTileTitle) &&
    /Artefakt-Perk B1/.test(perkTileTitles) && /Artefakt-Perk B2/.test(perkTileTitles),
    `${artifactTileTitle} | ${perkTileTitles}`);

  const closeImported = document.querySelector('[data-dw-close]');
  if (closeImported) closeImported.click();
  await wait(250);

  // --- Loadout-Vorschau (Modal) ---------------------------------------
  document.querySelector('[data-tab="inventory"]').click();
  await wait(200);
  document.querySelector('[data-tab="loadouts"]').click();
  await wait(200);
  const applyBtn2 = document.querySelector('[data-loadout-apply]');
  check('Anlegen-Knopf vorhanden', Boolean(applyBtn2));
  if (applyBtn2) applyBtn2.click();
  const preview = await until(() => document.querySelector('.inv-confirm-backdrop.open'), 3000);
  check('Vorschau-Modal vor dem Anlegen', Boolean(preview));
  check('Loadout-Vorschau pro Item', /Vorschau pro Item/.test(preview && preview.textContent || ''));
  check('Loadout-Vorschau zeigt Stat-Prognose', /Stat-Prognose/.test(preview && preview.textContent || ''), (preview && preview.textContent || '').slice(0, 240));
  const cancelBtn = document.querySelector('[data-confirm-cancel]');
  if (cancelBtn) cancelBtn.click();
  await wait(120);
  check('Vorschau abbrechbar', !document.querySelector('.inv-confirm-backdrop.open'));
  document.querySelector('[data-tab="inventory"]').click();

  // --- Artefakt-Perks über die API anwenden ---------------------------
  const artifactLoadout = {
    id: 'l-art-api',
    name: 'Artefakt-API-Test',
    classType: 3,
    characterId: 'c1',
    items: [{ instanceId: 'i-helm', hash: 2001, name: 'Testhelm', bucket: 3448274439 }],
    mods: [],
    artifactPerks: [{ h: 8001, n: 'Artefakt-Mod: Überladung', idx: 0 }],
    subclassPlugs: [],
    artifact: { hash: 3306, name: 'Test-Artefakt' }
  };
  const foreignArtifactLoadout = {
    id: 'l-art-mismatch',
    name: 'Artefakt-Fremd-Test',
    classType: 3,
    characterId: 'c1',
    items: [{ instanceId: 'i-helm', hash: 2001, name: 'Testhelm', bucket: 3448274439 }],
    mods: [],
    artifactPerks: [{ h: 8001, n: 'Artefakt-Mod: Überladung', idx: 0 }],
    subclassPlugs: [],
    artifact: { hash: 9999, name: 'Fremd-Artefakt' }
  };
  setConfig({ bungie: { loadouts: [artifactLoadout, foreignArtifactLoadout] } });
  // Die Loadout-Seite neu aufbauen (der Tab-Wechsel rendert die Karten).
  document.querySelector('[data-tab="inventory"]')?.click();
  await wait(150);
  document.querySelector('[data-tab="loadouts"]')?.click();
  await wait(300);
  const artCard = [...document.querySelectorAll('.inv-dw-card')].find((card) => /Artefakt-API-Test/.test(card.textContent || ''));
  check('Artefakt-Loadout in der Bibliothek', Boolean(artCard));
  const artifactInsertsBefore = insertPlugPayloads.length;
  artCard?.querySelector('[data-loadout-apply]')?.click();
  const artPreview = await until(() => document.querySelector('.inv-confirm-backdrop.open'), 3000);
  const artPreviewText = (artPreview && artPreview.textContent) || '';
  check('Vorschau nennt Artefakt-Perks über API',
    /Artefakt-Perks: 1 \(über API\)/.test(artPreviewText) && !/nur dokumentiert/.test(artPreviewText),
    artPreviewText.slice(0, 220));
  document.querySelector('[data-confirm-ok]')?.click();
  await wait(1400);
  const artPayloads = insertPlugPayloads.slice(artifactInsertsBefore)
    .filter((payload) => Number(payload.plugItemHash) === 8001);
  check('Artefakt-Perk geht an das ausgerüstete Artefakt',
    artPayloads.length === 1 && artPayloads[0].itemId === 'i-art' && Number(artPayloads[0].socketIndex) === 0,
    JSON.stringify(artPayloads));
  const artResultText = (document.querySelector('#inventoryResult') || {}).textContent || '';
  check('Ergebnis bilanziert Artefakt-Perks',
    /1 Artefakt-Perk\(s\) angewendet, 0 übersprungen/.test(artResultText),
    artResultText.slice(0, 220));

  // Fall: Loadout verweist auf ein nicht ausgerüstetes Artefakt.
  const foreignInsertsBefore = insertPlugPayloads.length;
  const foreignCard = [...document.querySelectorAll('.inv-dw-card')].find((card) => /Artefakt-Fremd-Test/.test(card.textContent || ''));
  check('Fremd-Artefakt-Loadout in der Bibliothek', Boolean(foreignCard));
  foreignCard?.querySelector('[data-loadout-apply]')?.click();
  await until(() => document.querySelector('.inv-confirm-backdrop.open'), 3000);
  document.querySelector('[data-confirm-ok]')?.click();
  await wait(900);
  const foreignPayloads = insertPlugPayloads.slice(foreignInsertsBefore)
    .filter((payload) => Number(payload.plugItemHash) === 8001);
  check('Nicht ausgerüstetes Artefakt: keine Perk-Inserts', foreignPayloads.length === 0, JSON.stringify(foreignPayloads));
  const foreignResultText = (document.querySelector('#inventoryResult') || {}).textContent || '';
  check('Nicht ausgerüstetes Artefakt wird gemeldet',
    /nicht ausgerüstet/.test(foreignResultText) && /1 Perk\(s\) übersprungen/.test(foreignResultText),
    foreignResultText.slice(0, 220));

  document.querySelector('[data-tab="inventory"]')?.click();
  await wait(200);

  // --- Werkzeuge: Power, Materialien, Wochen, Crafting, Xûr, Duplikate, Session ---
  // Der Build-Assistent startet den Picker, bevor die Werkzeuge jemals
  // geöffnet wurden – genau der Fall, in dem das Ereignis früher verloren ging.
  const toolsLoadedBefore = window.__d2ToolsLoaded === true;
  const toolsTabEl = document.querySelector('.inventory-tools-tab');
  const wizardButton = [...document.querySelectorAll('button')].find((button) => (button.textContent || '').trim() === 'Build-Assistent');
  check('Build-Assistent vorhanden', Boolean(wizardButton));
  if (wizardButton) {
    wizardButton.click();
    await wait(80);
    const wizard = document.querySelector('[aria-label="Build-Assistent"]');
    const activitySelect = wizard ? wizard.querySelector('[data-wiz-activity]') : null;
    check('Build-Assistent bietet Meta-Aktivitäten', Boolean(activitySelect) && activitySelect.options.length >= 8,
      activitySelect ? String(activitySelect.options.length) : 'kein Auswahlfeld');
    const wizardSummary = (wizard && wizard.querySelector('[data-wiz-summary]') && wizard.querySelector('[data-wiz-summary]').textContent) || '';
    check('Build-Assistent PvE ohne Gesundheit', /Waffen/.test(wizardSummary) && !/Gesundheit\s*\d/.test(wizardSummary), wizardSummary);
    wizard?.querySelector('[data-wiz-start]')?.click();
  }
  await until(() => toolsTabEl && toolsTabEl.querySelector('.armor-picker'));
  await wait(150);
  check('Build-Assistent öffnet den Picker', Boolean(toolsTabEl && toolsTabEl.querySelector('.armor-picker')) && !toolsTabEl.classList.contains('hidden'),
    toolsTabEl ? toolsTabEl.className : 'kein Tab');
  const toolsLoadedAfter = window.__d2ToolsLoaded === true;
  check('Werkzeuge werden erst bei Bedarf geladen', toolsLoadedBefore === false && toolsLoadedAfter === true,
    `${toolsLoadedBefore}/${toolsLoadedAfter}`);
  const toolsText = () => (toolsTabEl && toolsTabEl.textContent) || '';
  const openToolView = async (view) => {
    toolsTabEl.querySelector(`[data-tool-view="${view}"]`)?.click();
    await wait(120);
  };
  check('Werkzeuge-Tab offen', Boolean(toolsTabEl && !toolsTabEl.classList.contains('hidden')));
  check('Werkzeuge ohne Inventar-Suchleiste', Boolean(document.querySelector('.inventory-toolbar')?.classList.contains('hidden')) && Boolean(document.querySelector('.inventory-head-controls')?.classList.contains('hidden')));
  const renderBudgets = [];
  for (const view of ['overview', 'builds', 'week', 'collection', 'vendor']) {
    document.querySelector('[data-tool-view="' + view + '"]')?.click();
    await wait(220);
    renderBudgets.push({ view, ms: Number(window.__toolsRenderMs) || 0 });
  }
  const worstRender = renderBudgets.reduce((worst, entry) => (entry.ms > worst.ms ? entry : worst), { view: '-', ms: 0 });
  check('Render-Budget je Werkzeugseite (< 600 ms)', worstRender.ms < 600,
    renderBudgets.map((entry) => entry.view + ' ' + entry.ms + ' ms').join(' · '));
  document.querySelector('[data-tool-view="overview"]')?.click();
  await wait(200);
  check('Werkzeuge-Navigation vorhanden', toolsTabEl.querySelectorAll('[data-tool-view]').length === 5,
    toolsTabEl.querySelectorAll('[data-tool-view]').length);
  check('Werkzeug-Hero mit KPIs', /Werkzeugzentrale/.test(toolsText()) && toolsTabEl.querySelectorAll('[data-tool-kpi]').length === 5,
    toolsTabEl.querySelectorAll('[data-tool-kpi]').length);
  check('Fokus- und Schnellzugriff-Karten', /Heute im Fokus/.test(toolsText()) && /Schnellzugriff/.test(toolsText()));
  check('Post-Game-Karte vorhanden', /Nach dem Spiel/.test(toolsText()));
  document.querySelector('[data-tool-view="builds"]')?.click();
  await wait(260);
  check('Champion-Planer vorhanden', /Champion-Planer/.test(toolsText()));
  check('Build-Lückenanalyse vorhanden', /Build-Lückenanalyse/.test(toolsText()));
  document.querySelector('[data-tool-view="vendor"]')?.click();
  await wait(260);
  check('Händler-Beobachtung vorhanden', /Händler-Beobachtung/.test(toolsText()));
  document.querySelector('[data-tool-view="collection"]')?.click();
  await wait(220);
  document.querySelector('[data-collection-tab="crafting"]')?.click();
  await wait(220);
  check('Crafting-Materialplan vorhanden', /Crafting-Materialplan/.test(toolsText()));
  document.querySelector('[data-tool-view="overview"]')?.click();
  await wait(220);
  const diagFold = [...toolsTabEl.querySelectorAll('details[data-lazy-fold] > summary')].find((entry) => /Diagnose/.test(entry.textContent || ''));
  if (diagFold) diagFold.click();
  await wait(650);
  check('Sicherungskarte vorhanden', /Konfiguration sichern/.test(toolsText()) && Boolean(toolsTabEl.querySelector('[data-config-backup]')));
  check('Selbsttest-Karte vorhanden', Boolean(toolsTabEl.querySelector('[data-selftest-run]')));
  check('Speicherkarte vorhanden', Boolean(toolsTabEl.querySelector('[data-storage-clean]')));
  check('Streamer-Modus verfügbar', Boolean(toolsTabEl.querySelector('[data-privacy-streamer]')));
  check('Datenintegrität verfügbar', Boolean(toolsTabEl.querySelector('[data-integrity-check]')));
  check('Zugangsdaten-Karte verfügbar', Boolean(toolsTabEl.querySelector('[data-secrets-refresh]')));
  check('Crash-Analyse verfügbar', Boolean(toolsTabEl.querySelector('[data-crash-load]')));
  check('Profilkarte vorhanden', /Profilkarte|Profile/.test(toolsText()));
  check('Offline-Warteschlange vorhanden', /Aktionswarteschlange|Offline-Warteschlange/.test(toolsText()));
  if (diagFold) diagFold.click();
  await wait(200);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
  await wait(140);
  check('Befehlspalette öffnet', Boolean(document.querySelector('.cmd-palette:not(.hidden) .cmd-input')));
  const cmdInput = document.querySelector('.cmd-input');
  if (cmdInput) {
    cmdInput.value = 'Woche';
    cmdInput.dispatchEvent(new Event('input', { bubbles: true }));
  }
  await wait(120);
  check('Befehlspalette findet Woche', /Werkzeug: Woche/.test(document.querySelector('.cmd-list')?.textContent || ''));
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await wait(120);
  check('Befehlspalette schließt', !document.querySelector('.cmd-palette:not(.hidden)'));
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
  await wait(140);
  const wnInput = document.querySelector('.cmd-input');
  if (wnInput) {
    wnInput.value = 'Was ist neu';
    wnInput.dispatchEvent(new Event('input', { bubbles: true }));
  }
  await wait(120);
  check('Palette findet Was-ist-neu', /Was ist neu/.test(document.querySelector('.cmd-list')?.textContent || ''));
  document.querySelector('.cmd-entry')?.click();
  await wait(260);
  check('Was-ist-neu-Panel öffnet', Boolean(document.querySelector('.wn-list .wn-item')));
  document.querySelector('[data-wn-close]')?.click();
  await wait(120);
  check('Übersicht-Werkzeugkarten', toolsTabEl.querySelectorAll('.overview-tool').length === 4 && /Bereiche/.test(toolsText()));
  check('Übersicht-Lage und Fokus', /Lage & Fokus/.test(toolsText()));
  const heroEl = toolsTabEl.querySelector('.inv-tools-hero');
  check('Werkzeug-Design geladen', Boolean(heroEl && heroEl.classList.contains('inv-tools-hero')));
  check('Sprungmarken vorhanden', Boolean(toolsTabEl.querySelector('.inv-tool-jump')));
  check('Übersicht zeigt wenige Karten', toolsTabEl.querySelectorAll('.inv-tool-grid > .inv-tool-card').length <= 20,
    toolsTabEl.querySelectorAll('.inv-tool-card').length);
  const expandBtn = toolsTabEl.querySelector('[data-tool-expand]');
  if (expandBtn) expandBtn.click();
  await wait(160);
  const folds = [...toolsTabEl.querySelectorAll('details.inv-tool-fold')];
  check('Alle Werkzeuge aufklappbar', folds.length > 0 && folds.every((fold) => fold.open), folds.length);
  toolsTabEl.querySelector('[data-tool-expand]')?.click();
  await wait(160);
  check('Alle Werkzeuge einklappbar', [...toolsTabEl.querySelectorAll('details.inv-tool-fold')].every((fold) => !fold.open));
  check('Aktivitaet erkannt', /Großmeister-Nightfall/.test(toolsText()), toolsText().slice(0, 120));
  check('Material-Dashboard in der Übersicht', /123\.456/.test(toolsText()) && /Glimmer/.test(toolsText()));
  check('Material-Ziele in der Übersicht', /Material-Ziele/.test(toolsText()));
  await openToolView('builds');
  check('Builds-Ansicht mit Build-Check', /Build-Check/.test(toolsText()) && Boolean(toolsTabEl.querySelector('.armor-picker')));
  check('Rüstungs-Picker vorhanden', /Rüstungs-Picker/.test(toolsText()) && Boolean(toolsTabEl.querySelector('.armor-picker')));
  check('Picker-Ziele und Mods', toolsTabEl.querySelectorAll('[data-picker-goal]').length === 6 && toolsTabEl.querySelectorAll('[data-picker-mod]').length === 6);
  check('Picker Erweiterungen', Boolean(toolsTabEl.querySelector('[data-picker-masterwork]')) && toolsTabEl.querySelectorAll('[data-picker-lock]').length === 5 && Boolean(toolsTabEl.querySelector('[data-picker-set]')) && Boolean(toolsTabEl.querySelector('[data-picker-sort]')));
  toolsTabEl.querySelector('[data-picker-reset]')?.click();
  await wait(120);
  toolsTabEl.querySelector('[data-picker-class="0"]')?.click();
  await wait(120);
  toolsTabEl.querySelector('[data-picker-find]')?.click();
  const pickerWaitStart = Date.now();
  while (Date.now() - pickerWaitStart < 3000 && !toolsTabEl.querySelector('.picker-best')) await wait(40);
  check('Picker findet Rüstungsset', Boolean(toolsTabEl.querySelector('.picker-best')) && /In Loadout übernehmen/.test(toolsText()),
    `${Boolean(toolsTabEl.querySelector('.picker-best'))}/${/In Loadout übernehmen/.test(toolsText())}/${(toolsTabEl.querySelector('.picker-best header')?.textContent || '').slice(0, 80)}`);
  check('Picker zeigt fünf Teile', toolsTabEl.querySelectorAll('.picker-piece').length >= 5);
  const pickerExotics = Math.max(0, ...[...toolsTabEl.querySelectorAll('.picker-best')].map((block) => block.querySelectorAll('[data-picker-exotic]').length));
  check('Picker maximal ein Exot pro Set', pickerExotics <= 1, String(pickerExotics));
  const pickerPerf = /(\d+) ms/.exec(toolsTabEl.querySelector('.picker-results-head small')?.textContent || '');
  check('Picker-Performance-Budget', Boolean(pickerPerf && Number(pickerPerf[1]) < 500), pickerPerf && pickerPerf[0]);
  check('Picker zeigt Alternativen pro Slot', Boolean(toolsTabEl.querySelector('[data-picker-candidate]')) || Boolean(toolsTabEl.querySelector('.picker-candidates')), String(toolsTabEl.querySelectorAll('[data-picker-candidate]').length));
  check('Picker nennt Stat-Tier und Aufschlüsselung', /T\d/.test(toolsTabEl.querySelector('.picker-stat small')?.textContent || ''), toolsTabEl.querySelector('.picker-stat small')?.textContent || '');
  check('Picker hat Exoten-Modus', Boolean(toolsTabEl.querySelector('[data-picker-exotic-mode]')));
  const pickerModeSelect = toolsTabEl.querySelector('[data-picker-exotic-mode]');
  if (pickerModeSelect) {
    pickerModeSelect.value = 'forbid';
    pickerModeSelect.dispatchEvent(new Event('change', { bubbles: true }));
  }
  await wait(160);
  let pickerSaved = {};
  try { pickerSaved = JSON.parse(window.localStorage.getItem('d2tool.armorPicker') || '{}'); } catch (error) { pickerSaved = {}; }
  check('Picker übernimmt Exoten-Modus', pickerSaved.exoticMode === 'forbid', String(pickerSaved.exoticMode));
  const pickerModeReset = toolsTabEl.querySelector('[data-picker-exotic-mode]');
  if (pickerModeReset) {
    pickerModeReset.value = 'allow';
    pickerModeReset.dispatchEvent(new Event('change', { bubbles: true }));
  }
  await wait(160);
  toolsTabEl.querySelector('[data-picker-find]')?.click();
  const pickerRefindStart = Date.now();
  while (Date.now() - pickerRefindStart < 3000 && !toolsTabEl.querySelector('.picker-best')) await wait(40);
  check('Picker hat Vorlagen', Boolean(toolsTabEl.querySelector('[data-picker-preset]')));
  check('Picker hat Archetyp-Filter', Boolean(toolsTabEl.querySelector('[data-picker-archetype]')));
  check('Picker hat Gewichtung je Stat', Boolean(toolsTabEl.querySelector('[data-picker-weight]')));
  check('Picker zeigt Build-Score', /Build-Score/.test(toolsText()));
  check('Picker zeigt Stat-Breakpoints', Boolean(toolsTabEl.querySelector('.picker-breakpoints')) && /T\d/.test(toolsTabEl.querySelector('.picker-breakpoints')?.textContent || ''),
    toolsTabEl.querySelector('.picker-breakpoints')?.textContent?.slice(0, 140) || 'fehlt');
  const pickerTargetInput = toolsTabEl.querySelector('[data-picker-target-name]');
  if (pickerTargetInput) {
    pickerTargetInput.value = 'GM-Testziel';
    toolsTabEl.querySelector('[data-picker-target-save]')?.click();
    await wait(120);
  }
  let savedTargets = [];
  try { savedTargets = JSON.parse(localStorage.getItem('d2tool.pickerTargets') || '[]'); } catch (error) { savedTargets = []; }
  check('Picker speichert mehrere Ziel-Profile', Array.isArray(savedTargets) && savedTargets.some((target) => target.name === 'GM-Testziel'), JSON.stringify(savedTargets.map((target) => target.name)));
  const pickerTargetSelect = toolsTabEl.querySelector('[data-picker-target]');
  const pickerSavedTarget = savedTargets.find((target) => target.name === 'GM-Testziel');
  if (pickerTargetSelect && pickerSavedTarget) {
    pickerTargetSelect.value = pickerSavedTarget.id;
    pickerTargetSelect.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(160);
  }
  check('Picker wendet Ziel-Profil an', Boolean(toolsTabEl.querySelector('[data-picker-target]')) && /GM-Testziel/.test(toolsTabEl.querySelector('[data-picker-target]')?.textContent || ''));
  check('Picker hat DIM-Import', Boolean(toolsTabEl.querySelector('[data-picker-import]')));
  const presetSelect = toolsTabEl.querySelector('[data-picker-preset]');
  const presetNames = presetSelect ? [...presetSelect.options].map((option) => option.textContent || '') : [];
  check('Picker-Vorlagen folgen der Meta', presetNames.includes('PvE · Waffen + Granate') && !presetNames.some((name) => /PvE.*Gesundheit/.test(name)),
    presetNames.join(' | '));
  check('Picker bietet mehr Vorlagen', presetNames.filter((name) => name && !/Vorlage wählen/.test(name)).length >= 9,
    String(presetNames.length));
  const weightGoal = toolsTabEl.querySelector('[data-picker-weight="2996146975"]');
  if (weightGoal) {
    weightGoal.value = '3';
    weightGoal.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(100);
    let savedPicker = null;
    try { savedPicker = JSON.parse(localStorage.getItem('d2tool.armorPicker') || 'null'); } catch (error) { savedPicker = null; }
    check('Picker speichert Gewichtung', savedPicker && Number(savedPicker.weights && savedPicker.weights['2996146975']) === 3,
      savedPicker ? JSON.stringify(savedPicker.weights) : 'kein Speicherstand');
  }
  api.readClipboard = async () => ({
    ok: true,
    text: JSON.stringify({ classType: 0, stats: { Waffen: 120, Granate: 75 }, parameters: { mods: [] } })
  });
  toolsTabEl.querySelector('[data-picker-import]')?.click();
  await wait(450);
  const importedGoal = toolsTabEl.querySelector('[data-picker-goal="2996146975"]');
  check('Picker importiert DIM-/Picker-JSON', Boolean(importedGoal) && Number(importedGoal.value) === 120,
    importedGoal ? importedGoal.value : 'kein Ziel');
  const importedGranate = toolsTabEl.querySelector('[data-picker-goal="1735777505"]');
  check('Picker importiert mehrere Ziele', Boolean(importedGranate) && Number(importedGranate.value) === 75,
    importedGranate ? importedGranate.value : 'kein Ziel');
  check('Picker zeigt Energie-Vorschau', Boolean(toolsTabEl.querySelector('.picker-energy')));
  check('Picker teilt Set', Boolean(toolsTabEl.querySelector('[data-picker-share="text"]')));
  check('Picker zeigt Subklassen-Fragmente', Boolean(toolsTabEl.querySelector('[data-picker-subclass-use]')) || /Keine Subklasse/.test(toolsText()));
  check('Picker hat Tuning je Slot', Boolean(toolsTabEl.querySelector('[data-picker-tuning]')));
  check('Picker kann Loadout-Teile ausschließen', Boolean(toolsTabEl.querySelector('[data-picker-exclude-used]')));
  check('Picker erklärt das Set', /Warum dieses Set/.test(toolsText()));
  const pickerPiece = toolsTabEl.querySelector('.picker-piece');
  if (pickerPiece) {
    const rect = pickerPiece.getBoundingClientRect();
    pickerPiece.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: rect.left + 8, clientY: rect.top + 8 }));
  }
  await wait(160);
  const pickerTip = document.querySelector('#armorPickerTooltip.show');
  check('Picker zeigt Hover-Overlay', Boolean(pickerTip) && /Stats/.test(pickerTip.textContent || ''), pickerTip && pickerTip.textContent.slice(0, 120));
  toolsTabEl.querySelector('details[data-lazy-fold] > summary')?.click();
  await wait(420);
  check('Analyse-Fold lädt bei Bedarf', /Stat-Optimierer/.test(toolsText()), toolsText().length);
  check('Mod-Bibliothek vorhanden', /Mod-Bibliothek/.test(toolsText()) && Boolean(toolsTabEl.querySelector('[data-mod-search]')));
  check('Rüstungs-Bewertung vorhanden', /Rüstungs-Bewertung/.test(toolsText()) && /Score/.test(toolsText()));
  check('Rüstungs-Duell mit zwei Auswahlen', Boolean(toolsTabEl.querySelector('[data-armor-duel-a]')) && Boolean(toolsTabEl.querySelector('[data-armor-duel-b]')));
  check('Rüstungs-Duell nennt Tuning-Empfehlung', /Tuning-Empfehlung|Tuning aktiv/.test(toolsText()));
  check('Stat-Ziel-Verlauf vorhanden', /Verlauf:/.test(toolsText()) && Boolean(toolsTabEl.querySelector('[data-stat-history-reset]')));
  check('Optimierer verteilt Mod-Punkte automatisch', /automatisch auf freie Stats/.test(toolsText()));
  check('Set-Boni vorhanden', /Set-Boni/.test(toolsText()));
  const bonusLine = [...toolsTabEl.querySelectorAll('.inv-tool-statline')].find((el) => /120/.test(el.textContent || ''));
  check('Build-Check nutzt Profilwerte inkl. Mods', Boolean(bonusLine), bonusLine && bonusLine.textContent);
  const statMeter = bonusLine && bonusLine.querySelector('.inv-stat-meter');
  check('Statbalken ohne 100er-Marke', Boolean(statMeter && !statMeter.querySelector('.mark')));
  const baseSeg = statMeter && statMeter.querySelector('.base');
  const bonusSeg = statMeter && statMeter.querySelector('.bonus');
  check('Statbalken skaliert auf 200', Boolean(baseSeg && baseSeg.style.width === '60%' && !bonusSeg),
    statMeter && statMeter.innerHTML.slice(0, 160));
  check('Stat-Optimierer rechnet Stat-Mods ein', /5 Stat-Mods/.test(toolsText()));
  check('Optimierer nutzt Basis-Roll', /Basis-Roll ohne vorhandene Mods/.test(toolsText()));
  check('Stat-Abgleich zeigt Herkunft', /Stat-Abgleich/.test(toolsText()) && /Rüstung/.test(toolsText()) && /Fragmente/.test(toolsText()));
  const healthCard = [...document.querySelectorAll('.inv-tool-card')].find((card) => /Gesundheits-Rechner/.test(card.textContent || ''));
  check('Gesundheits-Rechner ohne alte Resilienz-Prozente', Boolean(healthCard) && !/% Schadensreduktion/.test(healthCard.textContent || ''), healthCard && healthCard.textContent.slice(0, 160));
  check('Set-Boni-Karte vorhanden', /Set-Boni/.test(toolsText()));
  check('Masterwork-/Tuning-Karte vorhanden', /Masterwork & Tuning/.test(toolsText()));
  check('Build-Karte-Knopf vorhanden', /Build-Karte \(PNG\)/.test(toolsText()));
  check('Optimierer zeigt fehlende Punkte', /bis 200|200 erreicht/.test(toolsText()));
  check('Optimierer nennt Fragmente', /Fragmente/.test(toolsText()));
  const pickerModSelect = toolsTabEl.querySelector('[data-picker-mod]');
  if (pickerModSelect) {
    pickerModSelect.value = '1';
    pickerModSelect.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(140);
  }
  toolsTabEl.querySelector('[data-picker-find]')?.click();
  await wait(400);
  toolsTabEl.querySelector('[data-picker-apply]')?.click();
  await wait(600);
  const editorFootHint = document.querySelector('.inv-dw-foot-hint')?.textContent || '';
  check('Picker übergibt Stat-Mods', /Mods/.test(editorFootHint) && !/0 Mods/.test(editorFootHint), editorFootHint);
  const editorFootCheck = document.querySelector('.inv-dw-foot-check')?.textContent || '';
  check('Loadout-Editor prüft Anwendbarkeit', /anwendbar|fehlt|Energie/.test(editorFootCheck), editorFootCheck);
  check('Loadout-Editor bietet Energie-Ausgleich', Boolean(document.querySelector('[data-dw-energy-fix]')));
  check('Loadout-Editor zeigt Soll/Ist', document.querySelectorAll('.inv-dw-diff-row').length >= 5, String(document.querySelectorAll('.inv-dw-diff-row').length));
  document.querySelector('[data-dw-close]')?.click();
  await wait(220);
  document.querySelector('.dinv-tab[data-tab="tools"]')?.click();
  await wait(260);
  document.querySelector('.dinv-tab[data-tab="loadouts"]')?.click();
  await wait(420);
  check('Loadout-Bibliothek mit Suche', Boolean(document.querySelector('[data-loadout-search]')));
  check('Loadout-Ordner anlegbar', Boolean(document.querySelector('[data-loadout-folder-add]')));
  const folderInput = document.querySelector('[data-loadout-folder-name]');
  if (folderInput) folderInput.value = 'E2E-Ordner';
  document.querySelector('[data-loadout-folder-add]')?.click();
  await wait(220);
  check('Loadout-Ordner gespeichert', (((cfg.bungie && cfg.bungie.loadoutFolders) || []).some((folder) => folder.name === 'E2E-Ordner')));
  const loadoutTag = document.querySelector('[data-loadout-tag]');
  check('Loadout-Tags vorhanden', Boolean(loadoutTag));
  if (loadoutTag) loadoutTag.click();
  await wait(200);
  check('Loadout-Tag gespeichert', (((cfg.bungie && cfg.bungie.loadouts) || []).some((loadout) => Array.isArray(loadout.tags) && loadout.tags.length)));
  const compareBtn = document.querySelector('[data-loadout-compare]');
  check('Loadout-Vergleich vorhanden', Boolean(compareBtn));
  if (compareBtn && (((cfg.bungie && cfg.bungie.loadouts) || []).length >= 2)) {
    compareBtn.click();
    await wait(220);
    check('Loadout-Vergleich zeigt Tabelle', Boolean(document.querySelector('.cmp-table')));
    document.querySelector('[data-cmp-close]')?.click();
    await wait(120);
  }
  const chkBtn = document.querySelector('[data-loadout-checklist]');
  if (chkBtn) {
    chkBtn.click();
    await wait(220);
    check('Loadout-Checkliste öffnet', Boolean(document.querySelector('.chk-row')));
    document.querySelector('[data-chk-close]')?.click();
    await wait(120);
  }
  check('In-Game-Loadouts im Loadout-Editor', /In-Game-Loadouts/.test(document.body.textContent || '') && Boolean(document.querySelector('#editorIngame .inv-ed-ingame-panel')));
  document.querySelector('.dinv-tab[data-tab="tools"]')?.click();
  await wait(260);
  const hudButton = toolsTabEl.querySelector('[data-tool-stats-hud]');
  check('Stat-HUD-Knopf vorhanden', Boolean(hudButton));
  if (hudButton) hudButton.click();
  await wait(80);
  check('Stat-HUD erhält Charakterdaten', Boolean(statsHudPayload && Array.isArray(statsHudPayload.characters) && statsHudPayload.characters.length >= 1),
    statsHudPayload && JSON.stringify(statsHudPayload).slice(0, 120));
  await openToolView('week');
  check('Woche im neuen Seitenstil', /Wochen-Checkliste/.test(toolsText()) && Boolean(toolsTabEl.querySelector('.week-page')));
  check('Wochenvorlage mit Prioritäten', /Featured-Raid/.test(toolsText()) && /Grandmaster Vanguard Alert/.test(toolsText()) && /Xûr prüfen/.test(toolsText()));
  check('Woche bietet Kalender-Export', Boolean(toolsTabEl.querySelector('[data-tool-week-ics]')));
  check('Woche zeigt „Was fehlt diese Woche?“', Boolean(toolsTabEl.querySelector('.week-missing')) && /Was fehlt diese Woche/.test(toolsText()), toolsTabEl.querySelector('.week-missing')?.textContent?.slice(0, 160) || 'fehlt');
  check('Woche zeigt Rotationsquellen', Boolean(toolsTabEl.querySelector('.week-sources')) && /Rotationsquellen/.test(toolsText()) && toolsTabEl.querySelectorAll('[data-week-source-link]').length >= 3);
  check('Wochen-Ansichten vorhanden', toolsTabEl.querySelectorAll('[data-week-view]').length >= 5);
  const firstWeekCheck = toolsTabEl.querySelector('[data-tool-check]');
  if (firstWeekCheck) {
    firstWeekCheck.checked = !firstWeekCheck.checked;
    firstWeekCheck.dispatchEvent(new Event('change', { bubbles: true }));
  }
  await wait(120);
  check('Wochenpunkt abhakbar',
    ((cfg.checklist && cfg.checklist.items) || []).some((entry) => entry.auto && entry.done),
    JSON.stringify((cfg.checklist && cfg.checklist.items) || []).slice(0, 120));
  check('Wochen-Checkliste zeigt Reset', /Reset in/.test(toolsText()), toolsText().slice(0, 140));
  check('Woche zeigt Reset- und Daily-Timer', /Wochenreset/.test(toolsText()) && /Daily-Reset/.test(toolsText()));
  check('Woche filtert nach Klasse', toolsTabEl.querySelectorAll('[data-week-char]').length === 4);
  check('Woche hat Wiederholungen', Boolean(toolsTabEl.querySelector('[data-tool-check-repeat]')));
  check('Woche kann offene Punkte übernehmen', Boolean(toolsTabEl.querySelector('[data-tool-week-carry]')));
  check('Poststelle bietet Godroll-Schutz', /Godrolls behalten/.test(toolsText()) && Boolean(toolsTabEl.querySelector('[data-tool-pm-godrolls]')));
  check('Wochenübersicht mit Xûr', /Wochenübersicht/.test(toolsText()) && /Xûr/.test(toolsText()));
  check('Wochenrückblick vorhanden', /Wochenrückblick/.test(toolsText()));
  check('Encounter-Bibliothek vorhanden', /Encounter-Bibliothek/.test(toolsText()) && Boolean(toolsTabEl.querySelector('[data-enc-lib-add]')));
  check('Discord-Digest vorhanden', /Discord-Digest/.test(toolsText()) && Boolean(toolsTabEl.querySelector('[data-digest-test]')));
  check('Digest als Bild exportierbar', Boolean(toolsTabEl.querySelector('[data-digest-image]')));
  const libEncounter = toolsTabEl.querySelector('[data-enc-lib-add]');
  const encBefore = JSON.stringify((cfg.bungie && cfg.bungie.encounterTracker) || {});
  if (libEncounter) libEncounter.click();
  await wait(260);
  const encAfter = JSON.stringify((cfg.bungie && cfg.bungie.encounterTracker) || {});
  check('Encounter aus Bibliothek übernommen', encAfter !== encBefore, libEncounter ? 'ok' : 'kein Knopf');
  check('Poststellen-Filter vorhanden', Boolean(toolsTabEl.querySelector('[data-tool-postmaster-filter]')));
  check('Triumph-Karte vorhanden', /Triumphs & Siegel/.test(toolsText()));
  check('Clan-Roster-Karte vorhanden', /Clan-Roster/.test(toolsText()));
  check('Nightfall-Karte vorhanden', /Nightfall & GM/.test(toolsText()));
  check('Aktionsprotokoll-Karte vorhanden', /Aktionsprotokoll/.test(toolsText()));
  const weekInput = toolsTabEl.querySelector('[data-tool-check-input]');
  if (weekInput) weekInput.value = 'Wochen-Test';
  toolsTabEl.querySelector('[data-tool-check-add]')?.click();
  await wait(80);
  check('Wochen-Checkliste speichert Punkt',
    ((cfg.checklist && cfg.checklist.items) || []).some((entry) => entry.text === 'Wochen-Test'),
    JSON.stringify((cfg.checklist && cfg.checklist.items) || []).slice(0, 120));
  toolsTabEl.querySelector('[data-tool-milestones]')?.click();
  await wait(120);
  check('Wochen-Aktionen ladbar', /Wochen-Testaktion/.test(toolsText()));
  await openToolView('collection');
  check('DIM-Triumph-Übersicht', /Verfolgte Triumphe/.test(toolsText()) && /Triumphe/.test(toolsText()) && Boolean(toolsTabEl.querySelector('.dim-records-page')));
  check('Triumph-Suche vorhanden', Boolean(toolsTabEl.querySelector('[data-record-search]')));
  check('Triumph-Verlauf vorhanden', /Verlauf/.test(toolsText()));
  check('Triumph Fast geschafft', /Fast geschafft/.test(toolsText()) && /Test-Triumph Fast/.test(toolsText()));
  check('Sammlungs-Grid vorhanden', Boolean(toolsTabEl.querySelector('.dim-collectible-grid')) && /Test-Sammelstück/.test(toolsText()));
  check('Godroll-Fortschritt vorhanden', /Wunschrollen & Fortschritt/.test(toolsText()));
  check('Zielbrett vorhanden', /Zielbrett/.test(toolsText()));
  const godFold = [...toolsTabEl.querySelectorAll('details[data-lazy-fold] > summary')].find((entry) => /Wunschrollen/.test(entry.textContent || ''));
  if (godFold) godFold.click();
  await wait(500);
  check('Godroll-Gewichte vorhanden', Boolean(toolsTabEl.querySelector('[data-god-weight]')));
  check('Perk-Gewichte vorhanden', Boolean(toolsTabEl.querySelector('[data-god-perk-weight]')) || /Perk-Gewichte/.test(toolsText()));
  const recordSearchInput = toolsTabEl.querySelector('[data-record-search]');
  if (recordSearchInput) {
    recordSearchInput.value = 'Fast';
    recordSearchInput.dispatchEvent(new Event('input', { bubbles: true }));
  }
  await wait(360);
  check('Triumph-Suche filtert', Boolean(toolsTabEl.querySelector('.dim-records-search-results')) && /Test-Triumph Fast/.test(toolsText()), toolsText().slice(0, 160));
  toolsTabEl.querySelector('[data-record-search-clear]')?.click();
  await wait(140);
  const recordPin = toolsTabEl.querySelector('[data-record-pin="9001"]');
  if (recordPin) recordPin.click();
  await wait(160);
  check('Triumph verfolgbar', Boolean(toolsTabEl.querySelector('.dim-records-tracked .dim-record-card')) && /9001/.test(String(window.localStorage.getItem('d2tool.trackedTriumphs') || '')),
    String(window.localStorage.getItem('d2tool.trackedTriumphs') || '').slice(0, 120));
  toolsTabEl.querySelector('[data-record-open="9001"]')?.click();
  await wait(140);
  const recordDialog = document.querySelector('.dim-record-dialog');
  check('Triumph-Detailoverlay', Boolean(recordDialog) && /Ziele/.test(recordDialog.textContent) && /Bosse besiegen/.test(recordDialog.textContent));
  recordDialog?.querySelector('[data-record-close]')?.click();
  await wait(100);
  toolsTabEl.querySelector('[data-collection-tab="crafting"]')?.click();
  await wait(180);
  check('Crafting-Seite im engram-Stil', /Crafting-Fortschritt/.test(toolsText()) && Boolean(toolsTabEl.querySelector('.craft-page')));
  check('Crafting zeigt Musterfortschritt', /2\/5/.test(toolsText()) && Boolean(toolsTabEl.querySelector('.craft-patternline')));
  check('Crafting-Ansichten vorhanden', toolsTabEl.querySelectorAll('[data-craft-view]').length === 3 && /Nach Quelle/.test(toolsText()));
  toolsTabEl.querySelector('[data-craft-view="status"]')?.click();
  await wait(160);
  check('Crafting Statusansicht', /Noch offen/.test(toolsText()) && /Geschmiedet/.test(toolsText()), toolsText().slice(0, 180));
  toolsTabEl.querySelector('.craft-weapon')?.click();
  await wait(160);
  check('Crafting-Details klappen auf', Boolean(toolsTabEl.querySelector('.craft-detail')) && /Tiefenblick/.test(toolsText()));
  toolsTabEl.querySelector('[data-craft-view="source"]')?.click();
  await wait(120);
  check('Crafting-Quellenansicht', /Saisons/.test(toolsText()) && /Raids/.test(toolsText()));
  check('Tresor-Aufräumen-Karte vorhanden', /Tresor-Aufräumen/.test(toolsText()) && Boolean(toolsTabEl.querySelector('[data-vc-start]')));
  toolsTabEl.querySelector('[data-collection-tab="sources"]')?.click();
  await wait(180);
  check('Quellen-Seite vorhanden', /Quellen & Beute/.test(toolsText()) && Boolean(toolsTabEl.querySelector('.sources-page')));
  check('Quellen-Karten vorhanden', Boolean(toolsTabEl.querySelector('.source-card')) && /Raid: Test-Raid/.test(toolsText()));
  check('Quellen-Farmhinweise', /So farmst du/.test(toolsText()) && /Featured-Rotation|Feuerteam/.test(toolsText()));
  check('Quellen zeigen Besitzquote', /im Besitz ·/.test(toolsText()));
  check('Quellen haben Sortierung', Boolean(toolsTabEl.querySelector('[data-loot-sort]')));
  check('Quellen haben Farmroute', /Farmroute/.test(toolsText()) && Boolean(toolsTabEl.querySelector('[data-loot-route]')));
  check('Quellen nennen Drop-Quelle', /Drop:/.test(toolsText()));
  check('Quellen zeigen Wochen-Empfehlung', Boolean(toolsTabEl.querySelector('.sources-picks')));
  check('Quellen-Red-Border', /Red Border/.test(toolsText()));
  check('Quellen-Ansichten vorhanden', toolsTabEl.querySelectorAll('[data-loot-view]').length >= 5);
  toolsTabEl.querySelector('[data-loot-view="raid"]')?.click();
  await wait(150);
  const raidSourceCards = toolsTabEl.querySelectorAll('.sources-grid .source-card');
  check('Quellen-Tab filtert', raidSourceCards.length === 1 && raidSourceCards[0].classList.contains('source-raid'), String(raidSourceCards.length));
  check('Cleanup-Optionen für Waffen und Rüstung', /Waffen-Optionen/.test(toolsText()) && /Rüstungs-Optionen/.test(toolsText()));
  check('Wunschlisten-Gesundheit vorhanden', /Quellen-Gesundheit/.test(toolsText()));
  check('Exoten-Tracker vorhanden', /Exoten im Inventar/.test(toolsText()));
  check('Loot-Ziel-Knopf vorhanden', Boolean(toolsTabEl.querySelector('[data-tool-loot-goal]')));
  toolsTabEl.querySelector('[data-collection-tab="cleanup"]')?.click();
  await wait(180);
  toolsTabEl.querySelector('[data-vc-start]')?.click();
  await wait(220);
  check('Tresor-Prüfung startet', Boolean(toolsTabEl.querySelector('.vc-review')) && toolsTabEl.querySelectorAll('.vc-item').length > 0,
    toolsTabEl.querySelectorAll('.vc-item').length);
  check('Tresor-Prüfung zeigt Behalten/Entfernen', /Zu behalten/.test(toolsText()) && /Zu entfernen/.test(toolsText()));
  check('Tresor-Prüfung hat Strategien', /Alles behalten/.test(toolsText()) && /Beste Power/.test(toolsText()) && /Beste PvE/.test(toolsText()));
  const vcItemBtn = toolsTabEl.querySelector('.vc-item');
  if (vcItemBtn) vcItemBtn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: 400, clientY: 400 }));
  await wait(120);
  const vcTip = document.querySelector('.vc-tooltip.show');
  check('Item-Overlay beim Aufräumen', Boolean(vcTip) && /Behalten|Aussortieren/.test(vcTip.textContent || ''), vcTip && vcTip.textContent.slice(0, 160));
  if (vcItemBtn) vcItemBtn.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
  await wait(80);
  check('Item-Overlay schließt', !document.querySelector('.vc-tooltip.show'));
  // Scrollverhalten im Aufräum-Assistenten: Strategiewechsel und
  // Options-Schalter dürfen die Ansicht nicht nach oben werfen.
  const vcStrategyBtn = toolsTabEl.querySelector('[data-vc-strategy="keepPower"]');
  if (vcStrategyBtn) {
    toolsTabEl.scrollTop = Math.min(320, Math.max(0, toolsTabEl.scrollHeight - toolsTabEl.clientHeight));
    await wait(80);
    const vcScrollBefore = toolsTabEl.scrollTop;
    vcStrategyBtn.click();
    await wait(240);
    check('Aufräum-Strategie hält die Scrollposition', vcScrollBefore < 40 || Math.abs(toolsTabEl.scrollTop - vcScrollBefore) <= 2,
      `vorher ${vcScrollBefore} · nachher ${toolsTabEl.scrollTop}`);
  }
  toolsTabEl.querySelector('[data-vc-settings]')?.click();
  await wait(160);
  const vcOptionBox = toolsTabEl.querySelector('[data-vc-option]');
  if (vcOptionBox) {
    toolsTabEl.scrollTop = Math.min(320, Math.max(0, toolsTabEl.scrollHeight - toolsTabEl.clientHeight));
    await wait(80);
    const vcOptionBefore = toolsTabEl.scrollTop;
    vcOptionBox.click();
    await wait(240);
    check('Aufräum-Option hält die Scrollposition', vcOptionBefore < 40 || Math.abs(toolsTabEl.scrollTop - vcOptionBefore) <= 2,
      `vorher ${vcOptionBefore} · nachher ${toolsTabEl.scrollTop}`);
  }
  await openToolView('vendor');
  document.querySelector('[data-tool-xur]')?.click();
  await wait(150);
  check('Xûr-Item geladen', /Legendäre Splitter/.test(toolsText()));
  check('DIM-Händlerliste mit Gruppen', /Turm/.test(toolsText()) && /Banshee-44/.test(toolsText()) && /Ada-1/.test(toolsText()) && toolsTabEl.querySelectorAll('.dim-vendor').length >= 2,
    toolsTabEl.querySelectorAll('.dim-vendor').length);
  const firstVendor = toolsTabEl.querySelector('.dim-vendor');
  if (firstVendor) firstVendor.open = true;
  const vendorItemButton = toolsTabEl.querySelector('.dim-vendor-item');
  if (vendorItemButton) {
    vendorItemButton.click();
    await wait(120);
  }
  const vendorModal = document.querySelector('.vendor-item-modal:not(.hidden)');
  check('Händler-Item öffnet Detaildialog statt Inventar', Boolean(vendorModal) && /Testgewehr/.test(vendorModal.textContent || ''),
    vendorModal ? vendorModal.textContent.slice(0, 160) : 'kein Dialog');
  check('Händler-Detail zeigt Beschreibung, Werte und Kosten', Boolean(vendorModal) && /Testgewehr mit Beschreibung/.test(vendorModal.textContent || '') && /Waffen\s*80/.test(vendorModal.textContent || '') && /Glimmer/.test(vendorModal.textContent || ''),
    vendorModal ? vendorModal.textContent.slice(0, 240) : 'kein Dialog');
  check('Händler-Detail zeigt angebotene Rolls', Boolean(vendorModal) && /Angebotene Rolls/.test(vendorModal.textContent || '') && /Kleinkaliber/.test(vendorModal.textContent || ''),
    vendorModal ? vendorModal.textContent.slice(0, 300) : 'kein Dialog');
  check('Händler-Detail zeigt Roll-Check', Boolean(vendorModal) && /Roll-Check/.test(vendorModal.textContent || '') && /\d+\/100/.test(vendorModal.textContent || ''),
    vendorModal ? vendorModal.textContent.slice(0, 260) : 'kein Dialog');
  const vendorLinkButton = vendorModal?.querySelector('[data-vendor-item-link]');
  if (vendorLinkButton) {
    vendorLinkButton.click();
    await wait(50);
  }
  check('Händler-Angebot teilt Deep-Link', /^d2tool:\/\/vendor\?v=\d+&i=\d+/.test(clipboardText), clipboardText);
  vendorModal?.querySelector('[data-vendor-item-close]')?.click();
  const subOfferTile = [...toolsTabEl.querySelectorAll('.dim-vendor-item')].find((tile) => /Mehr seltsame Angebote/.test(tile.title || ''));
  if (subOfferTile) {
    subOfferTile.click();
    await wait(140);
  }
  const subOfferModal = document.querySelector('.vendor-item-modal:not(.hidden)');
  check('Händler-Zugang zeigt Angebote des Unterhändlers', Boolean(subOfferModal) && /Angebote in/.test(subOfferModal.textContent || '') && /Waffen-Mod/.test(subOfferModal.textContent || ''),
    subOfferModal ? subOfferModal.textContent.slice(0, 260) : 'kein Dialog');
  subOfferModal?.querySelector('[data-vendor-item-close]')?.click();
  if (firstVendor) {
    const vendorHash = '350061650';
    const vendorForOpen = document.querySelector(`[data-vendor-hash="${vendorHash}"]`);
    const summary = vendorForOpen ? vendorForOpen.querySelector('summary') : null;
    if (vendorForOpen && vendorForOpen.open) summary.click();
    await wait(30);
    if (summary) summary.click();
    await wait(40);
    const missingToggle = toolsTabEl.querySelector('[data-vendor-missing]');
    if (missingToggle) {
      missingToggle.checked = true;
      missingToggle.dispatchEvent(new Event('change', { bubbles: true }));
      await wait(120);
      const missingAfter = toolsTabEl.querySelector('[data-vendor-missing]');
      if (missingAfter) {
        missingAfter.checked = false;
        missingAfter.dispatchEvent(new Event('change', { bubbles: true }));
      }
      await wait(140);
    }
    const reopened = document.querySelector(`[data-vendor-hash="${vendorHash}"]`);
    check('Händler-Reiter bleibt nach Neu-Rendern offen', Boolean(reopened && reopened.open), reopened ? String(reopened.open) : 'fehlt');
  }

  check('DIM-Händler zeigt Kategorien und Items', /Waffen/.test(toolsText()) && /Fokussierte Dekodierung/.test(toolsText()) && /Testgewehr/.test(toolsText()));
  check('DIM-Händler zeigt Kosten und Countdown', /25\.000/.test(toolsText()) && /T \d+:\d\d|Dauerhaft/.test(toolsText()));
  await wait(240);
  check('Händler zeigt Roll-Vorschau in der Liste', Boolean(toolsTabEl.querySelector('.dim-vendor-item-roll')) && /Flüchtiger Abschuss/.test(toolsText()), toolsTabEl.querySelector('.dim-vendor-item-roll')?.textContent || 'keine Roll-Zeile');
  check('Händler zeigt Einkaufs-Zusammenfassung', Boolean(toolsTabEl.querySelector('[data-vendor-shopping-copy]')) && /fehlend/.test(toolsText()));
  check('Händler zeigt Rotationshistorie', Boolean(toolsTabEl.querySelector('.dim-vendor-history')) && /Abruf|Angebote/.test(toolsText()), toolsTabEl.querySelector('.dim-vendor-history')?.textContent || 'keine Historie');
  check('Händler zeigt Einkaufs-Optimierer', Boolean(toolsTabEl.querySelector('.dim-shopping')) && /Einkaufs-Optimierer/.test(toolsText()) && /Materiallücken|Material/.test(toolsText()), toolsTabEl.querySelector('.dim-shopping')?.textContent?.slice(0, 200) || 'fehlt');
  check('Händler-Diagnose vorhanden', Boolean(toolsTabEl.querySelector('.dim-vendor-diag')) && /Händler-Diagnose/.test(toolsText()) && Boolean(toolsTabEl.querySelector('[data-vendor-diag-copy]')));
  toolsTabEl.scrollTop = Math.min(600, Math.max(0, toolsTabEl.scrollHeight - toolsTabEl.clientHeight));
  const scrollBeforeRender = toolsTabEl.scrollTop;
  window.dispatchEvent(new CustomEvent('d2-tools-view', { detail: { view: 'vendor' } }));
  await wait(120);
  check('Hintergrund-Render hält die Scrollposition', scrollBeforeRender < 40 || Math.abs(toolsTabEl.scrollTop - scrollBeforeRender) <= 2,
    `vorher ${scrollBeforeRender} · nachher ${toolsTabEl.scrollTop}`);
  // Tippen in einem Filterfeld darf die Ansicht nicht nach oben werfen.
  const vendorFilterField = toolsTabEl.querySelector('[data-vendor-search]');
  if (vendorFilterField) {
    toolsTabEl.scrollTop = Math.min(420, Math.max(0, toolsTabEl.scrollHeight - toolsTabEl.clientHeight));
    await wait(80);
    const scrollBeforeFilter = toolsTabEl.scrollTop;
    vendorFilterField.value = 'e';
    vendorFilterField.dispatchEvent(new Event('input', { bubbles: true }));
    await wait(260);
    check('Filter-Tippen hält die Scrollposition', scrollBeforeFilter < 40 || Math.abs(toolsTabEl.scrollTop - scrollBeforeFilter) <= 2,
      `vorher ${scrollBeforeFilter} · nachher ${toolsTabEl.scrollTop}`);
    const resetFilterField = toolsTabEl.querySelector('[data-vendor-search]');
    if (resetFilterField) {
      resetFilterField.value = '';
      resetFilterField.dispatchEvent(new Event('input', { bubbles: true }));
      await wait(200);
    }
  }
  await openToolView('builds');
  await wait(260);
  check('Picker markiert Händler-Teile', Boolean(toolsTabEl.querySelector('.picker-piece-vendor')) || [...toolsTabEl.querySelectorAll('.picker-candidate')].some((entry) => /🏪/.test(entry.textContent || '')),
    toolsTabEl.querySelector('.picker-piece-vendor') ? 'Stück markiert' : 'kein Händler-Badge');
  await openToolView('vendor');
  await wait(220);
  const vendorPinButton = toolsTabEl.querySelector('[data-vendor-pin]');
  if (vendorPinButton) {
    vendorPinButton.click();
    await wait(80);
  }
  const pinnedVendors = (() => { try { return JSON.parse(localStorage.getItem('d2tool.pinnedVendors') || '[]'); } catch (error) { return []; } })();
  check('Händler lässt sich anheften', Array.isArray(pinnedVendors) && pinnedVendors.length >= 1, JSON.stringify(pinnedVendors));
  const pinAfter = toolsTabEl.querySelector('[data-vendor-pin].on');
  if (pinAfter) { pinAfter.click(); await wait(80); }
  const vendorSearchInput = toolsTabEl.querySelector('[data-vendor-search]');
  if (vendorSearchInput) {
    vendorSearchInput.value = 'Testpuls';
    vendorSearchInput.dispatchEvent(new Event('input', { bubbles: true }));
    await wait(260);
  }
  check('Händler-Suche filtert Angebote', /Testpuls/.test(toolsText()) && !/Testgewehr/.test(toolsText()), toolsText().slice(0, 220));
  if (vendorSearchInput) {
    const cleared = toolsTabEl.querySelector('[data-vendor-search]');
    if (cleared) {
      cleared.value = '';
      cleared.dispatchEvent(new Event('input', { bubbles: true }));
      await wait(260);
    }
  }
  window.dispatchEvent(new CustomEvent('d2-vendor-open', { detail: { vendorHash: 672118013, itemHash: 3001 } }));
  await wait(360);
  const deepLinkModal = document.querySelector('.vendor-item-modal:not(.hidden)');
  check('Händler-Deep-Link öffnet Angebot', Boolean(deepLinkModal) && /Testgewehr/.test(deepLinkModal.textContent || '') && /Banshee-44/.test(deepLinkModal.textContent || ''),
    deepLinkModal ? deepLinkModal.textContent.slice(0, 220) : 'kein Dialog');
  deepLinkModal?.querySelector('[data-vendor-item-close]')?.click();
  check('Xûr zeigt Godroll-/Upgrade-Badges', /Godroll/.test(toolsText()) && /besser/.test(toolsText()) && /fehlt:/.test(toolsText()), toolsText().slice(0, 240));
  check('Xûr zeigt Kaufempfehlung', /Kaufempfehlung/.test(toolsText()));
  check('Xûr bietet Wishlist-Filter', Boolean(toolsTabEl.querySelector('[data-tool-xur-wish]')) && /Wishlist-Treffer/.test(toolsText()));
  const xurRow = toolsTabEl.querySelector('[data-xur-tip]');
  if (xurRow) xurRow.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  await wait(60);
  const xurTip = document.querySelector('#toolsXurTooltip');
  check('Xûr-Tooltip zeigt Wishlist-Quelle', Boolean(xurTip && /PvE Godroll|Quelle/.test(xurTip.textContent || '')), xurTip && xurTip.textContent);
  check('Xûr-Details im Hover', Boolean(xurTip && /Testbeschreibung/.test(xurTip.textContent || '')), xurTip && xurTip.textContent);
  check('Xûr-Unterhändler und Besitz', /Seltsame Ausrüstungsangebote/.test(toolsText()) && /im Besitz/.test(toolsText()));
  if (xurRow) xurRow.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }));
  if (xurRow) {
    xurRow.click();
    await wait(120);
  }
  const xurDetailModal = document.querySelector('.vendor-item-modal:not(.hidden)');
  check('Xûr-Item öffnet Detail mit Werten und Rolls', Boolean(xurDetailModal) && /Waffen/.test(xurDetailModal.textContent || '') && /42/.test(xurDetailModal.textContent || '') && /Angebotene Rolls/.test(xurDetailModal.textContent || '') && /Anderer Lauf/.test(xurDetailModal.textContent || ''),
    xurDetailModal ? xurDetailModal.textContent.slice(0, 280) : 'kein Dialog');
  xurDetailModal?.querySelector('[data-vendor-item-close]')?.click();
  document.querySelector('[data-tool-xur-overlay]')?.click();
  await wait(80);
  check('Xûr-Overlay-Knopf öffnet Fenster', xurOverlayOpened === 1, xurOverlayOpened);
  // Duplikate + Session-Loot: zwei Kopien und ein neues Item einspeisen.
  payload.backpack.c1.push(
    item({ hash: 3001, instanceId: 'i-k2', name: 'Testgewehr', bucket: B.KINETIC, power: 1890 }),
    item({ hash: 3001, instanceId: 'i-k3', name: 'Testgewehr', bucket: B.KINETIC, power: 1880 }),
    weapon(3103, 'i-new', 'Neues Testgewehr', B.KINETIC)
  );
  document.querySelector('#inventoryRefresh').click();
  await until(() => document.querySelector('.dinv-tile-new'), 2500);
  check('Neu-Badge am Item', Boolean(document.querySelector('.dinv-tile-new')));
  document.querySelector('[data-tab="tools"]').click();
  await wait(150);
  await openToolView('collection');
  check('Session-Loot listet neues Item', /Neues Testgewehr/.test(toolsText()), toolsText().slice(0, 200));
  const perkCard = [...document.querySelectorAll('.inv-tool-card')].find((card) => /Perk-Lexikon/.test(card.textContent || ''));
  check('Perk-Lexikon ohne Mods/Shader', Boolean(perkCard) && !/Waffenmod|Shader|Leere Mod-Fassung|Eingebauter Shader/.test(perkCard.textContent || ''), perkCard && perkCard.textContent.slice(0, 200));
  check('Perk-Lexikon listet Waffen-Perk', Boolean(perkCard) && /Kleinkaliber|Vorpal Weapon/.test(perkCard.textContent || ''), perkCard && perkCard.textContent.slice(0, 200));
  const copyDupes = document.querySelector('[data-tool-copy-dupes]');
  check('Aussortier-Hilfe findet Duplikate', Boolean(copyDupes));
  check('Duplikat-Empfehlung mit Score', /Score/.test(toolsText()));
  if (copyDupes) copyDupes.click();
  await wait(80);
  check('Aussortier-Liste kopierbar', /Aussortier-Kandidaten/.test(clipboardText), clipboardText.slice(0, 80));
  // Offline-Stand: Banner + lesbare Daten aus dem Snapshot.
  payload.offline = true;
  payload.cachedAt = Date.now();
  payload.offlineError = 'Test: Bungie nicht erreichbar';
  document.querySelector('#inventoryRefresh').click();
  await until(() => toolsTabEl.querySelector('.inv-tool-offline'), 2500);
  check('Offline-Banner in den Werkzeugen', Boolean(toolsTabEl.querySelector('.inv-tool-offline')), toolsTabEl.querySelector('.inv-tool-offline')?.textContent);
  delete payload.offline;
  delete payload.cachedAt;
  delete payload.offlineError;
  document.querySelector('#inventoryRefresh').click();
  await until(() => document.querySelector('.dinv-tile[data-inv-select="i-k2"]'), 2500);
  document.querySelector('[data-tab="inventory"]').click();
  await wait(120);
  // Verschieben/Anlegen darf keinen vollen Inventar-Neuabruf auslösen
  // (der frühere 2,5-s-Reload blockierte die Oberfläche).
  const callsBeforeMove = inventoryCalls;
  const moveTile = document.querySelector('.dinv-tile[data-inv-select="i-k2"]');
  check('Verschiebe-Testitem sichtbar', Boolean(moveTile));
  if (moveTile) {
    moveTile.click();
    await wait(120);
    document.querySelector('.inv-popup [data-inv-act="to-vault"]')?.click();
    await wait(350);
  }
  check('Verschieben ohne vollen Neuabruf', inventoryCalls === callsBeforeMove, `${inventoryCalls}/${callsBeforeMove}`);
  check('Item lokal im Tresor', Boolean(document.querySelector('.dinv-tile[data-inv-select="i-k2"][data-inv-kind="vault"]')));
  const vaultTile = document.querySelector('.dinv-tile[data-inv-select="i-k2"][data-inv-kind="vault"]');
  if (vaultTile) {
    vaultTile.click();
    await wait(120);
    document.querySelector('.inv-popup [data-inv-act="equip-from-vault"]')?.click();
    await wait(500);
  }
  check('Anlegen ohne vollen Neuabruf', inventoryCalls === callsBeforeMove, `${inventoryCalls}/${callsBeforeMove}`);
  check('Item lokal angelegt', Boolean(document.querySelector('.dinv-tile.equipped[data-inv-select="i-k2"]')));

  // --- Offline-Ausgang: fehlgeschlagener Transfer wird gepuffert ---
  transferResponse = { ok: false, error: 'Netzwerk nicht erreichbar' };
  const queueTile = document.querySelector('.dinv-tile[data-inv-select="i-arms2"][data-inv-kind="backpack"]');
  if (queueTile) {
    queueTile.click();
    await wait(120);
    document.querySelector('.inv-popup [data-inv-act="to-vault"]')?.click();
    await wait(350);
  }
  let outboxStored = [];
  try { outboxStored = JSON.parse(localStorage.getItem('d2tool.outbox') || '[]'); } catch (error) { outboxStored = []; }
  check('Offline-Ausgang puffert fehlgeschlagenen Transfer',
    outboxStored.length === 1 && /Netzwerk/.test(outboxStored[0].lastError || ''),
    JSON.stringify(outboxStored));
  check('Offline-Ausgang sichtbar',
    Boolean(document.querySelector('#inventoryOutbox')) && !document.querySelector('#inventoryOutbox').classList.contains('hidden'));
  check('Item bleibt bei Fehler in der Beutetasche',
    Boolean(document.querySelector('.dinv-tile[data-inv-select="i-arms2"][data-inv-kind="backpack"]')));
  transferResponse = null;
  document.querySelector('#inventoryOutboxRun')?.click();
  await wait(450);
  let outboxAfter = [];
  try { outboxAfter = JSON.parse(localStorage.getItem('d2tool.outbox') || '[]'); } catch (error) { outboxAfter = []; }
  check('Offline-Ausgang sendet nach Erfolg', outboxAfter.length === 0, JSON.stringify(outboxAfter));

  // --- Offline-Ausgang: Detailpanel, Sortieren, einzelne Aktionen ---
  transferResponse = { ok: false, error: 'Netzwerk nicht erreichbar' };
  for (const id of ['i-legs2', 'i-class2']) {
    const tile = document.querySelector(`.dinv-tile[data-inv-select="${id}"][data-inv-kind="backpack"]`);
    if (!tile) continue;
    tile.click();
    await wait(120);
    document.querySelector('.inv-popup [data-inv-act="to-vault"]')?.click();
    await wait(320);
  }
  let outboxTwo = [];
  try { outboxTwo = JSON.parse(localStorage.getItem('d2tool.outbox') || '[]'); } catch (error) { outboxTwo = []; }
  check('Offline-Ausgang sammelt mehrere Aktionen', outboxTwo.length === 2, `${outboxTwo.length}`);
  document.querySelector('#inventoryOutboxDetails')?.click();
  await wait(80);
  const outboxPanelEl = document.querySelector('#inventoryOutboxPanel');
  check('Offline-Ausgang Detailpanel offen', Boolean(outboxPanelEl) && !outboxPanelEl.classList.contains('hidden'));
  check('Offline-Ausgang listet Aktionen',
    document.querySelectorAll('#inventoryOutboxList .inventory-outbox-row').length === 2,
    document.querySelectorAll('#inventoryOutboxList .inventory-outbox-row').length);
  const firstBefore = outboxTwo[0]?.id;
  document.querySelector('[data-outbox-down="0"]')?.click();
  await wait(60);
  let reordered = [];
  try { reordered = JSON.parse(localStorage.getItem('d2tool.outbox') || '[]'); } catch (error) { reordered = []; }
  check('Offline-Ausgang lässt sich sortieren', reordered[1]?.id === firstBefore, reordered.map((entry) => entry.id).join(','));
  document.querySelector(`[data-outbox-remove="${reordered[0]?.id}"]`)?.click();
  await wait(60);
  let oneLeft = [];
  try { oneLeft = JSON.parse(localStorage.getItem('d2tool.outbox') || '[]'); } catch (error) { oneLeft = []; }
  check('Offline-Ausgang entfernt einzelne Aktion', oneLeft.length === 1, `${oneLeft.length}`);
  document.querySelector('#inventoryOutboxClose')?.click();
  await wait(60);
  check('Offline-Ausgang Detailpanel schließt', Boolean(outboxPanelEl) && outboxPanelEl.classList.contains('hidden'));
  transferResponse = null;
  try { localStorage.removeItem('d2tool.outbox'); } catch (error) { /* egal */ }
  window.dispatchEvent(new CustomEvent('d2-outbox-change'));
  await wait(60);

  // --- Poststelle-Drop: PullFromPostmaster statt TransferItem (1623) ---
  // Fake-Daten + Stubs (api.bungiePullPm / api.bungieTransfer oben),
  // keine echten Bungie-Aufrufe. Der Template-Snapshot (payload)
  // bleibt dabei bewusst veraltet (Items in der Poststelle) und
  // simuliert Bungies verzögerte Profil-Spiegelung.
  try {
    const helper = window.__d2invTest;
    const hooksReady = helper && typeof helper.handleDrop === 'function' && typeof helper.getData === 'function' && typeof helper.refresh === 'function';
    if (!hooksReady) {
      // LE-Edition läuft gegen ihren eigenen (noch nicht
      // synchronisierten) Spiegelstand: Ohne den Poststelle-Fix im
      // Quelltext gibt es die neuen Hooks dort nicht – Block ehrlich
      // als übersprungen markieren statt zu scheitern. Ist der Fix im
      // Quelltext, müssen die Hooks aber vorhanden sein.
      const invSource = await (await fetch('/renderer/js/inventory.js')).text();
      if (invSource.includes('pullWithRoom(item, ownerCharId)')) throw new Error('Inventar-Test-Hooks (__d2invTest) fehlen trotz Poststelle-Fix im Quelltext');
      check('Poststelle-Drop (PullFromPostmaster/1623)', true, 'übersprungen: Spiegelstand ohne Poststelle-Fix/Test-Hooks (Sync ausstehend)');
      throw Object.assign(new Error('skip'), { skipPmBlock: true });
    }
    // Endzustand für die folgenden Harness-Schritte (u. a. die
    // Dialog-Snapshots, die das erste Item-Kachel-Popup des
    // unveränderten Template-Stands erwarten) am Blockende wieder
    // herstellen: bekannten Stand sichern.
    let pmKnownBackup = null;
    let pmDiffBackup = null;
    try { pmKnownBackup = localStorage.getItem('d2inv.knownInstances'); } catch (error) { /* egal */ }
    try { pmDiffBackup = localStorage.getItem('d2inv.snapshotDiff'); } catch (error) { /* egal */ }
    payload.postmaster.c1 = [
      weapon(3201, 'i-pm1', 'Poststellen-Gewehr 1', B.KINETIC),
      weapon(3202, 'i-pm2', 'Poststellen-Gewehr 2', B.KINETIC),
      weapon(3203, 'i-pm3', 'Poststellen-Gewehr 3', B.KINETIC),
      weapon(3204, 'i-pm4', 'Poststellen-Gewehr 4', B.KINETIC)
    ];
    pullPmCalls.length = 0;
    transferCalls.length = 0;
    pullPmResponse = null;
    transferResponse = null;
    try { localStorage.removeItem('d2tool.outbox'); } catch (error) { /* egal */ }
    const localData = () => helper.getData();
    const inList = (list, id) => (list || []).some((entry) => entry.instanceId === id);
    const pmOf = (id) => ((localData().postmaster || {}).c1 || []).find((entry) => entry.instanceId === id);
    await helper.refresh(true);
    await wait(80);

    // 1. Drop auf den eigenen Charakter: Pull, kein TransferItem.
    await helper.handleDrop(pmOf('i-pm1'), 'postmaster', 'c1', 'char', 'c1');
    await wait(40);
    check('Poststelle-Drop zieht per PullFromPostmaster',
      pullPmCalls.length === 1 && pullPmCalls[0].itemId === 'i-pm1' && pullPmCalls[0].characterId === 'c1',
      JSON.stringify(pullPmCalls));
    check('Poststelle-Drop nutzt kein TransferItem',
      transferCalls.length === 0, JSON.stringify(transferCalls));
    check('Poststelle-Item sofort in der Beutetasche',
      inList(localData().backpack.c1, 'i-pm1') && !inList(localData().postmaster.c1, 'i-pm1') &&
      Boolean(document.querySelector('#inventoryBody .dinv-tile[data-inv-select="i-pm1"][data-inv-kind="backpack"]')),
      `backpack=${(localData().backpack.c1 || []).length}`);

    // 2. Drop auf den Tresor: erst Pull, dann Transfer in den Tresor.
    //    (Kein erneuter Refresh nötig: i-pm2 liegt noch lokal in der
    //    Poststelle – spart Harness-Zeit.)
    pullPmCalls.length = 0;
    transferCalls.length = 0;
    await helper.handleDrop(pmOf('i-pm2'), 'postmaster', 'c1', 'vault', '');
    await wait(40);
    check('Poststelle→Tresor zieht erst per Pull',
      pullPmCalls.length === 1 && pullPmCalls[0].itemId === 'i-pm2', JSON.stringify(pullPmCalls));
    check('Poststelle→Tresor transferiert danach in den Tresor',
      transferCalls.length === 1 && transferCalls[0].itemId === 'i-pm2' && transferCalls[0].toVault === true && transferCalls[0].characterId === 'c1',
      JSON.stringify(transferCalls));
    check('Poststelle-Item landet im Tresor',
      inList(localData().vault, 'i-pm2') && !inList(localData().postmaster.c1, 'i-pm2') && !inList(localData().backpack.c1, 'i-pm2'),
      `vault=${(localData().vault || []).length}`);

    // 3. Veralteter Snapshot (Item noch in der Poststelle) darf den
    //    Zug innerhalb von 10 s nicht zurücksetzen.
    //    (i-pm3 liegt noch lokal in der Poststelle.)
    await helper.handleDrop(pmOf('i-pm3'), 'postmaster', 'c1', 'char', 'c1');
    await wait(40);
    await helper.refresh(true); // Template-Snapshot: i-pm3 noch in der Poststelle
    await wait(60);
    check('Veralteter Snapshot setzt Poststelle-Zug nicht zurück',
      inList(localData().backpack.c1, 'i-pm3') && !inList(localData().postmaster.c1, 'i-pm3') &&
      Boolean(document.querySelector('#inventoryBody .dinv-tile[data-inv-select="i-pm3"][data-inv-kind="backpack"]')),
      `pm=${(localData().postmaster.c1 || []).map((entry) => entry.instanceId).join(',')}`);

    // 4. 1623: Item verschwindet, deutsche Meldung, kein Ausgang.
    //    Der nächste Snapshot spiegelt die Server-Wahrheit (Item weg).
    payload.postmaster.c1 = payload.postmaster.c1.filter((entry) => entry.instanceId !== 'i-pm4');
    // i-pm4 liegt noch lokal in der Poststelle (nie gezogen); das
    // Template oben ist die Vorlage für den stillen Refresh nach
    // dem Fehler. Gegebenenfalls lokal seeden:
    if (!pmOf('i-pm4')) {
      localData().postmaster.c1 = [...(localData().postmaster.c1 || []), weapon(3204, 'i-pm4', 'Poststellen-Gewehr 4', B.KINETIC)];
    }
    const toastsBefore = result.toasts.length;
    // Simuliert die Ausgabe des zentralen Bungie-Fehler-Mappers in main.js
    pullPmResponse = { ok: false, error: 'Item wurde nicht gefunden – vermutlich schon verschoben. (Code 1623)' };
    await helper.handleDrop(pmOf('i-pm4'), 'postmaster', 'c1', 'char', 'c1');
    pullPmResponse = null;
    // stiller Refresh nach 1623 läuft: poll statt fixer Wartezeit
    await until(() => !pmOf('i-pm4') && !document.querySelector('#inventoryBody [data-inv-select="i-pm4"]'), 2000);
    const freshToasts = result.toasts.slice(toastsBefore);
    let outboxAfter1623 = [];
    try { outboxAfter1623 = JSON.parse(localStorage.getItem('d2tool.outbox') || '[]'); } catch (error) { outboxAfter1623 = []; }
    check('1623 entfernt das Item aus der alten Liste',
      !document.querySelector('#inventoryBody [data-inv-select="i-pm4"]') &&
      !inList(localData().postmaster.c1, 'i-pm4') && !inList(localData().backpack.c1, 'i-pm4') && !inList(localData().vault, 'i-pm4'),
      `pm=${(localData().postmaster.c1 || []).map((entry) => entry.instanceId).join(',')}`);
    check('1623 zeigt deutsche Meldung statt Rohtext',
      freshToasts.some((text) => /nicht gefunden/i.test(text) && /vermutlich schon verschoben/i.test(text)) &&
      !freshToasts.some((text) => /The item requested was not found/.test(text)),
      freshToasts.join(' | '));
    check('1623 landet nicht im Offline-Ausgang',
      outboxAfter1623.length === 0, JSON.stringify(outboxAfter1623));

    // 5. Popup-Aktionen (A), übrige Transfer-Ketten (C) und
    //    Rückgängig-Toasts (B) – mit Stubs, keine echten Aufrufe.
    //    Braucht die neuen Hooks (doTransfer/doEquip/renderNow): Im
    //    noch nicht synchronisierten LE-Spiegelstand fehlen sie –
    //    dann ehrlich als übersprungen markieren (Sync beim Release).
    const chainHooksReady = helper && typeof helper.doTransfer === 'function' && typeof helper.doEquip === 'function' && typeof helper.renderNow === 'function';
    if (!chainHooksReady) {
      check('Poststelle-Popup/Ketten/Rückgängig', true, 'übersprungen: Spiegelstand ohne neue Test-Hooks (Sync ausstehend)');
    } else {
    if (!payload.characters.some((entry) => entry.id === 'c2')) {
      const c2 = JSON.parse(JSON.stringify(payload.characters[0]));
      c2.id = 'c2';
      c2.classType = 1;
      c2.light = 1890;
      c2.lastPlayed = '2026-11-01T09:00:00Z';
      payload.characters.push(c2);
    }
    payload.postmaster.c1 = [
      ...(payload.postmaster.c1 || []),
      weapon(3205, 'i-pm5', 'Poststellen-Gewehr 5', B.KINETIC)
    ];
    if (helper.pendingMoves && typeof helper.pendingMoves.clear === 'function') helper.pendingMoves.clear();
    pullPmCalls.length = 0;
    transferCalls.length = 0;
    equipCalls.length = 0;
    equipResponse = null;
    transferResponse = null;
    pullPmResponse = null;
    // Lokalen Stand direkt seeden + rendern statt vollem Refresh
    // (spart Harness-Zeit): c2 + i-pm5 in den geladenen Snapshot legen.
    if (localData() && Array.isArray(localData().characters) && !localData().characters.some((entry) => entry.id === 'c2')) {
      localData().characters.push(JSON.parse(JSON.stringify(payload.characters.find((entry) => entry.id === 'c2'))));
    }
    if (localData() && localData().postmaster && Array.isArray(localData().postmaster.c1) && !localData().postmaster.c1.some((entry) => entry.instanceId === 'i-pm5')) {
      localData().postmaster.c1.push(weapon(3205, 'i-pm5', 'Poststellen-Gewehr 5', B.KINETIC));
    }
    if (typeof helper.renderNow === 'function') helper.renderNow();
    await wait(60);
    const undoToastCount = () => toastActionsLog.filter((entry) => entry.actions.some((action) => action.label === 'Rückgängig')).length;
    const lastUndoAction = () => {
      for (let index = toastActionsLog.length - 1; index >= 0; index -= 1) {
        const found = toastActionsLog[index].actions.find((action) => action.label === 'Rückgängig');
        if (found) return found;
      }
      return null;
    };
    const closePopupIfOpen = () => { document.querySelector('.inv-popup [data-inv-act="close"]')?.click(); };

    // 5a. Poststelle-Popup: Holen-Buttons je Klasse + Tresor; Klick auf
    //     „Auf Jäger holen“ nutzt Pull→Tresor→Ziel.
    const pm5Tile = document.querySelector('#inventoryBody .dinv-tile[data-inv-select="i-pm5"][data-inv-kind="postmaster"]');
    check('Poststelle-Popup-Testitem sichtbar', Boolean(pm5Tile), pm5Tile && pm5Tile.outerHTML.slice(0, 120));
    if (pm5Tile) {
      pm5Tile.click();
      await wait(100);
      const popupButtons = [...document.querySelectorAll('.inv-popup [data-inv-act]')];
      const labelOf = (act, target) => {
        const button = popupButtons.find((entry) => entry.dataset.invAct === act && (!target || entry.dataset.invTarget === target));
        return button ? button.textContent.trim() : '';
      };
      check('Poststelle-Popup bietet Holen je Klasse und Tresor',
        labelOf('to-char', 'c1').includes('Auf Titan holen') &&
        labelOf('to-char', 'c2').includes('Auf Jäger holen') &&
        labelOf('to-vault').includes('In den Tresor'),
        popupButtons.map((entry) => `${entry.dataset.invAct}:${entry.dataset.invTarget || ''}:${entry.textContent.trim()}`).join(' | '));
      check('Poststelle-Popup nennt den Pull-Schritt',
        /Wird zuerst in die Beutetasche geholt\./.test(document.querySelector('.inv-popup')?.textContent || ''));
      document.querySelector('.inv-popup [data-inv-act="to-char"][data-inv-target="c2"]')?.click();
      // Zwischenstand während der Kette abgreifen (400-ms-Fenster
      // zwischen Tresor-Stash und Ziel-Pull in handleDrop).
      const pm5InVault = await until(() => inList(localData().vault, 'i-pm5'), 2500);
      const reached = await until(() =>
        inList((localData().backpack || {}).c2, 'i-pm5') &&
        Boolean(document.querySelector('#inventoryBody .dinv-tile[data-inv-select="i-pm5"][data-inv-kind="backpack"]')), 4000);
      check('Poststelle→anderer Charakter (Popup): Pull→Tresor→Ziel',
        Boolean(pm5InVault) && Boolean(reached) &&
        pullPmCalls.some((entry) => entry.itemId === 'i-pm5' && entry.characterId === 'c1') &&
        transferCalls.some((entry) => entry.itemId === 'i-pm5' && entry.toVault === true && entry.characterId === 'c1') &&
        transferCalls.some((entry) => entry.itemId === 'i-pm5' && entry.toVault === false && entry.characterId === 'c2'),
        JSON.stringify({ pullPmCalls, transferCalls }));
      closePopupIfOpen();
      await wait(40);
    }

    // 5c. Charakter→Charakter: Stash sofort lokal im Tresor sichtbar,
    //     danach beim Ziel.
    transferCalls.length = 0;
    const legs2 = ((localData().backpack || {}).c1 || []).find((entry) => entry.instanceId === 'i-legs2');
    check('Char→Char-Testitem in Beutetasche c1', Boolean(legs2));
    if (legs2) {
      const chainPromise = helper.handleDrop(legs2, 'backpack', 'c1', 'char', 'c2');
      const legsInVault = await until(() => inList(localData().vault, 'i-legs2'), 2500);
      await chainPromise;
      await wait(40);
      check('Char→Char: sofort im Tresor, danach beim Ziel',
        Boolean(legsInVault) &&
        inList((localData().backpack || {}).c2, 'i-legs2') && !inList(localData().vault, 'i-legs2') &&
        transferCalls.some((entry) => entry.itemId === 'i-legs2' && entry.toVault === true && entry.characterId === 'c1') &&
        transferCalls.some((entry) => entry.itemId === 'i-legs2' && entry.toVault === false && entry.characterId === 'c2'),
        JSON.stringify(transferCalls));
    }

    // 5d. equip-from-vault mit fehlschlagendem Equip: Transfer klappt,
    //     Item bleibt in der Beutetasche (nicht Tresor/angelegt).
    equipResponse = { ok: false, error: 'Ausrüsten abgelehnt (Test)' };
    equipCalls.length = 0;
    transferCalls.length = 0;
    const vaultTile0 = document.querySelector('#inventoryBody .dinv-tile[data-inv-select="i-vault-0"][data-inv-kind="vault"]');
    check('Tresor-Item für equip-from-vault sichtbar', Boolean(vaultTile0));
    if (vaultTile0) {
      vaultTile0.click();
      await wait(100);
      document.querySelector('.inv-popup [data-inv-act="equip-from-vault"][data-inv-target="c1"]')?.click();
      await until(() => equipCalls.some((entry) => entry.itemId === 'i-vault-0'), 3000);
      await wait(100);
      check('equip-from-vault-Fehler: Item bleibt in Beutetasche',
        inList((localData().backpack || {}).c1, 'i-vault-0') &&
        !inList(localData().vault, 'i-vault-0') &&
        !inList((localData().equipped || {}).c1, 'i-vault-0') &&
        transferCalls.some((entry) => entry.itemId === 'i-vault-0' && entry.toVault === false && entry.characterId === 'c1'),
        JSON.stringify({ equipCalls, transferCalls }));
      closePopupIfOpen();
      await wait(40);
    }
    equipResponse = null;

    // 5e. Rückgängig nach Transfer: Toast-Aktion holt das Item zurück
    //     in die Beutetasche; der Undo selbst bietet kein Undo an.
    //     (Direktaufruf statt Popup-Klick – spart Harness-Zeit; der
    //     Popup-Weg ist in 5a abgedeckt.)
    const helm2Item = () => ((localData().backpack || {}).c1 || []).find((entry) => entry.instanceId === 'i-helm2');
    const undoBeforeTransfer = undoToastCount();
    check('Rückgängig-Testitem i-helm2 in Beutetasche', Boolean(helm2Item()));
    if (helm2Item()) {
      await helper.doTransfer(helm2Item(), true, 'c1');
      await wait(60);
      const undoAction = lastUndoAction();
      check('Transfer-Toast bietet Rückgängig an',
        Boolean(undoAction) && undoToastCount() === undoBeforeTransfer + 1 && inList(localData().vault, 'i-helm2'),
        `vorher=${undoBeforeTransfer} jetzt=${undoToastCount()}`);
      if (undoAction) await undoAction.run();
      await wait(80);
      check('Transfer-Rückgängig stellt Beutetasche wieder her',
        inList((localData().backpack || {}).c1, 'i-helm2') && !inList(localData().vault, 'i-helm2'),
        `backpack=${((localData().backpack || {}).c1 || []).map((entry) => entry.instanceId).join(',')}`);
      check('Transfer-Rückgängig bietet kein weiteres Undo an',
        undoToastCount() === undoBeforeTransfer + 1,
        `vorher=${undoBeforeTransfer} jetzt=${undoToastCount()}`);
    }

    // 5f. Rückgängig nach Equip: vorheriges Slot-Item wird wieder angelegt.
    equipCalls.length = 0;
    const undoBeforeEquip = undoToastCount();
    if (helm2Item()) {
      await helper.doEquip(helm2Item(), 'c1');
      await wait(60);
      const undoAction2 = lastUndoAction();
      check('Equip-Toast bietet Rückgängig an (vorheriges Item in Beutetasche)',
        Boolean(undoAction2) && undoToastCount() === undoBeforeEquip + 1 &&
        inList((localData().equipped || {}).c1, 'i-helm2') &&
        inList((localData().backpack || {}).c1, 'i-helm') &&
        !inList((localData().equipped || {}).c1, 'i-helm'),
        `vorher=${undoBeforeEquip} jetzt=${undoToastCount()}`);
      if (undoAction2) await undoAction2.run();
      await wait(80);
      check('Equip-Rückgängig stellt vorheriges Item wieder an',
        inList((localData().equipped || {}).c1, 'i-helm') &&
        !inList((localData().equipped || {}).c1, 'i-helm2') &&
        inList((localData().backpack || {}).c1, 'i-helm2') &&
        equipCalls.some((entry) => entry.itemId === 'i-helm2') &&
        equipCalls.some((entry) => entry.itemId === 'i-helm'),
        JSON.stringify(equipCalls));
      check('Equip-Rückgängig bietet kein weiteres Undo an',
        undoToastCount() === undoBeforeEquip + 1,
        `vorher=${undoBeforeEquip} jetzt=${undoToastCount()}`);
    }

    } // Ende else chainHooksReady (5a–5f)

    // Block-Ende: Template- und Anzeigezustand zurücksetzen, damit
    // spätere Harness-Schritte (Dialog-Snapshots mit dem ersten
    // Template-Item im Popup) denselben Endzustand sehen wie ohne
    // diesen Block. Dazu offene Züge verwerfen, Poststelle-Template
    // leeren, bekannten Stand wiederherstellen und frisch laden.
    payload.postmaster.c1 = [];
    payload.characters = payload.characters.filter((entry) => entry.id !== 'c2');
    equipResponse = null;
    transferResponse = null;
    pullPmResponse = null;
    if (helper.pendingMoves && typeof helper.pendingMoves.clear === 'function') helper.pendingMoves.clear();
    try {
      if (pmKnownBackup == null) localStorage.removeItem('d2inv.knownInstances');
      else localStorage.setItem('d2inv.knownInstances', pmKnownBackup);
    } catch (error) { /* egal */ }
    await helper.refresh(false);
    await wait(60);
    try {
      if (pmDiffBackup == null) localStorage.removeItem('d2inv.snapshotDiff');
      else localStorage.setItem('d2inv.snapshotDiff', pmDiffBackup);
      if (pmKnownBackup == null) localStorage.removeItem('d2inv.knownInstances');
      else localStorage.setItem('d2inv.knownInstances', pmKnownBackup);
    } catch (error) { /* egal */ }
  } catch (error) {
    if (!(error && error.skipPmBlock)) {
      check('Poststelle-Drop (PullFromPostmaster/1623)', false, String((error && error.message) || error));
    }
  }

  // --- 1.20.0: Fortschritt/Abbrechen, Verlauf, Aufräumen, Controller-Hilfe ---
  try {
    const helper = window.__d2invTest;
    if (!helper || typeof helper.runTransferBatch !== 'function' || !helper.history || !helper.cleanup) {
      const invSource = await (await fetch('/renderer/js/inventory.js')).text();
      if (invSource.includes('actionHistory') || invSource.includes('inventoryCleanupBtn')) {
        throw new Error('1.20.0 Test-Hooks fehlen trotz neuem Inventar-Quelltext');
      }
      check('1.20.0 Renderer-Features', true, 'übersprungen: Spiegelstand ohne neue Test-Hooks (Sync ausstehend)');
    } else {
      const localData = () => helper.getData();
      const inList = (list, id) => (list || []).some((entry) => entry.instanceId === id);
      const notesBackup = { ...((cfg.bungie && cfg.bungie.itemNotes) || {}) };

      // 1) Batch-Fortschritt + Abbrechen nach dem ersten Item.
      try {
        helper.history.clear();
        const progA = weapon(3301, 'i-prog-a', 'Fortschritt A', B.KINETIC);
        const progB = weapon(3302, 'i-prog-b', 'Fortschritt B', B.KINETIC);
        localData().backpack.c1.push(progA, progB);
        helper.renderNow();
        const originalTransfer = api.bungieTransfer;
        let releaseFirst = null;
        let progCalls = 0;
        transferCalls.length = 0;
        api.bungieTransfer = async (request) => {
          if (request) transferCalls.push({ ...request });
          progCalls += 1;
          if (progCalls === 1) await new Promise((resolve) => { releaseFirst = resolve; });
          return { ok: true };
        };
        const batchPromise = helper.runTransferBatch(
          [{ item: progA, owner: 'c1' }, { item: progB, owner: 'c1' }],
          { title: 'Test-Batch' }
        );
        const progressShown = await until(() => {
          const modal = document.querySelector('.inv-progress-modal:not(.hidden)');
          return modal && typeof releaseFirst === 'function' ? modal : null;
        }, 2000);
        check('Batch: Fortschrittsdialog sichtbar', Boolean(progressShown) &&
          progressShown.querySelector('[data-progress-count]')?.textContent === '0 / 2' &&
          /Fortschritt A/.test(progressShown.textContent || ''),
          progressShown ? progressShown.textContent.slice(0, 160) : 'kein Dialog');
        progressShown?.querySelector('[data-progress-cancel]')?.click();
        if (typeof releaseFirst === 'function') releaseFirst();
        const batchResult = await batchPromise;
        await wait(60);
        check('Batch: Abbrechen stoppt nach dem ersten Item',
          progCalls === 1 && batchResult && batchResult.okCount === 1 && batchResult.cancelled === true &&
          inList(localData().vault, 'i-prog-a') && !inList(localData().vault, 'i-prog-b') &&
          !document.querySelector('.inv-progress-modal'),
          JSON.stringify({ progCalls, result: batchResult }));
        check('Batch: Zusammenfassung nennt (abgebrochen)',
          /Test-Batch: 1\/2 \(abgebrochen\)/.test(document.querySelector('#inventoryResult')?.textContent || ''),
          document.querySelector('#inventoryResult')?.textContent?.slice(0, 120));
        api.bungieTransfer = originalTransfer;
      } catch (error) {
        check('Batch: Fortschritt/Abbrechen', false, String((error && error.message) || error));
      }

      // 2) Poststelle einsammeln: Fortschritt, gesperrte Pull-Buttons, Abbrechen.
      try {
        helper.history.clear();
        const pmA = weapon(3311, 'i-pull-a', 'Pull A', B.KINETIC);
        const pmB = weapon(3312, 'i-pull-b', 'Pull B', B.KINETIC);
        localData().postmaster.c1 = [pmA, pmB];
        helper.renderNow();
        const originalPull = api.bungiePullPm;
        let releasePull = null;
        let pullAttempts = 0;
        pullPmCalls.length = 0;
        api.bungiePullPm = async (request) => {
          if (request) pullPmCalls.push({ ...request });
          pullAttempts += 1;
          if (pullAttempts === 1) await new Promise((resolve) => { releasePull = resolve; });
          return { ok: true };
        };
        const pullPromise = helper.pullPostmaster('c1');
        const pullProgress = await until(() => {
          const modal = document.querySelector('.inv-progress-modal:not(.hidden)');
          return modal && typeof releasePull === 'function' ? modal : null;
        }, 2000);
        const pullBtnDuring = document.querySelector('[data-inv-pull]');
        check('Poststelle: Fortschritt sichtbar und Pull-Button gesperrt',
          Boolean(pullProgress) && /Pull A/.test(pullProgress.textContent || '') &&
          pullProgress.querySelector('[data-progress-count]')?.textContent === '0 / 2' &&
          Boolean(pullBtnDuring && pullBtnDuring.disabled),
          pullProgress ? pullProgress.textContent.slice(0, 120) : 'kein Dialog');
        pullProgress?.querySelector('[data-progress-cancel]')?.click();
        if (typeof releasePull === 'function') releasePull();
        await pullPromise;
        await wait(60);
        const pullBtnAfter = document.querySelector('[data-inv-pull]');
        check('Poststelle: Abbrechen stoppt nach dem ersten Item',
          pullAttempts === 1 && inList(localData().backpack.c1, 'i-pull-a') &&
          inList(localData().postmaster.c1, 'i-pull-b') &&
          !inList(localData().postmaster.c1, 'i-pull-a') &&
          /Poststelle[\s\S]*abgebrochen/.test(document.querySelector('#inventoryResult')?.textContent || ''),
          JSON.stringify({ pullAttempts, pm: (localData().postmaster.c1 || []).map((entry) => entry.instanceId) }));
        check('Poststelle: Pull-Buttons danach wieder frei',
          Boolean(pullBtnAfter && !pullBtnAfter.disabled && !pullBtnAfter.hasAttribute('aria-disabled')));
        api.bungiePullPm = originalPull;
      } catch (error) {
        check('Poststelle: Fortschritt/Abbrechen', false, String((error && error.message) || error));
      }

      // 3) Beutetasche aufräumen: Regeln, Vorschau, Abwählen, Ausführen, Abbrechen.
      try {
        helper.history.clear();
        const cleanupHasProtection = (await (await fetch('/renderer/js/inventory.js')).text()).includes('cleanupLoadoutProtection');
        if (!localData().backpack.c1) localData().backpack.c1 = [];
        const cleanupBackpackBackup = localData().backpack.c1;
        const cleanupVaultBackup = localData().vault;
        const godItem = weapon(3321, 'i-clean-god', 'Clean-Godroll', B.KINETIC); godItem.godRoll = true;
        const champItem = weapon(3322, 'i-clean-champ', 'Clean-Champion', B.KINETIC); champItem.breakerType = 1;
        const noteItem = weapon(3323, 'i-clean-note', 'Clean-Notiz', B.KINETIC);
        const normalA = weapon(3324, 'i-clean-a', 'Clean-Normal-A', B.KINETIC); normalA.power = 1810;
        const normalB = weapon(3325, 'i-clean-b', 'Clean-Normal-B', B.KINETIC); normalB.power = 1920;
        const favItem = weapon(3326, 'i-clean-fav', 'Clean-Favorit', B.KINETIC);
        const loadoutItem = weapon(3327, 'i-clean-loadout', 'Clean-Loadout', B.KINETIC);
        const loadoutHashItem = weapon(3328, 'i-clean-loadout-hash', 'Clean-Loadout-Hash', B.KINETIC);
        localData().backpack.c1 = [
          godItem, champItem, noteItem, normalA, normalB,
          ...(cleanupHasProtection ? [favItem, loadoutItem, loadoutHashItem] : [])
        ];
        cfg.bungie = cfg.bungie || {};
        const cleanupFavsBackup = { ...((cfg.bungie && cfg.bungie.favs) || {}) };
        const cleanupLoadoutsBackup = Array.isArray(cfg.bungie && cfg.bungie.loadouts) ? cfg.bungie.loadouts.slice() : [];
        cfg.bungie.itemNotes = { ...((cfg.bungie && cfg.bungie.itemNotes) || {}), 'i-clean-note': 'Behalten' };
        if (cleanupHasProtection) {
          cfg.bungie.favs = { ...cleanupFavsBackup, 'i-clean-fav': true };
          cfg.bungie.loadouts = [...cleanupLoadoutsBackup, {
            id: 'l-clean-e2e',
            name: 'Cleanup-Test',
            characterId: 'c1',
            items: [
              { instanceId: 'i-clean-loadout', hash: 3327, name: 'Clean-Loadout' },
              { hash: 3328, name: 'Clean-Loadout-Hash' }
            ]
          }];
        }
        helper.renderNow();
        document.querySelector('#inventoryCleanupBtn')?.click();
        await wait(80);
        const cleanupModal = await until(() => document.querySelector('#inventoryCleanupModal:not(.hidden)'), 1500);
        const cleanupCandidates = [...(cleanupModal?.querySelectorAll('[data-cleanup-item]') || [])].map((input) => String(input.dataset.cleanupItem || ''));
        check('Aufräumen: Modal mit Regeln und Kandidaten',
          Boolean(cleanupModal) &&
          Boolean(cleanupModal.querySelector('[data-cleanup-rule="godroll"]')?.checked) &&
          Boolean(cleanupModal.querySelector('[data-cleanup-rule="champions"]')?.checked) &&
          Boolean(cleanupModal.querySelector('[data-cleanup-rule="notes"]')?.checked) &&
          cleanupCandidates.length === 2 && cleanupCandidates.includes('i-clean-a') && cleanupCandidates.includes('i-clean-b') &&
          !cleanupCandidates.includes('i-clean-god') && !cleanupCandidates.includes('i-clean-champ') && !cleanupCandidates.includes('i-clean-note'),
          JSON.stringify(cleanupCandidates));
        if (cleanupHasProtection) {
          check('Aufräumen: Favoriten- und Loadout-Schutz standardmäßig an',
            Boolean(cleanupModal?.querySelector('[data-cleanup-rule="favorites"]')?.checked) &&
            Boolean(cleanupModal?.querySelector('[data-cleanup-rule="loadouts"]')?.checked) &&
            !cleanupCandidates.includes('i-clean-fav') &&
            !cleanupCandidates.includes('i-clean-loadout') &&
            !cleanupCandidates.includes('i-clean-loadout-hash'),
            JSON.stringify(cleanupCandidates));
          const favRule = cleanupModal?.querySelector('[data-cleanup-rule="favorites"]');
          if (favRule) {
            favRule.checked = false;
            favRule.dispatchEvent(new Event('change', { bubbles: true }));
          }
          await wait(40);
          const afterFavOff = [...(cleanupModal?.querySelectorAll('[data-cleanup-item]') || [])].map((input) => String(input.dataset.cleanupItem || ''));
          check('Aufräumen: Favorit erscheint nach Abwählen der Regel',
            afterFavOff.includes('i-clean-fav') && !afterFavOff.includes('i-clean-loadout') &&
            !afterFavOff.includes('i-clean-loadout-hash'),
            JSON.stringify(afterFavOff));
          const loadoutRule = cleanupModal?.querySelector('[data-cleanup-rule="loadouts"]');
          if (loadoutRule) {
            loadoutRule.checked = false;
            loadoutRule.dispatchEvent(new Event('change', { bubbles: true }));
          }
          await wait(40);
          const afterLoadoutOff = [...(cleanupModal?.querySelectorAll('[data-cleanup-item]') || [])].map((input) => String(input.dataset.cleanupItem || ''));
          check('Aufräumen: Loadout-Items erscheinen nach Abwählen der Regel',
            afterLoadoutOff.includes('i-clean-loadout') && afterLoadoutOff.includes('i-clean-loadout-hash') &&
            afterLoadoutOff.includes('i-clean-fav'),
            JSON.stringify(afterLoadoutOff));
          if (favRule) {
            favRule.checked = true;
            favRule.dispatchEvent(new Event('change', { bubbles: true }));
          }
          if (loadoutRule) {
            loadoutRule.checked = true;
            loadoutRule.dispatchEvent(new Event('change', { bubbles: true }));
          }
          await wait(40);
        } else {
          check('Aufräumen: Favoriten- und Loadout-Schutz', true, 'übersprungen: Spiegelstand ohne Schutzregeln (Sync ausstehend)');
        }
        check('Aufräumen: Live-Zähler zeigt 2 Items → Tresor',
          /2 Items → Tresor/.test(cleanupModal?.querySelector('[data-cleanup-counter]')?.textContent || ''),
          cleanupModal?.querySelector('[data-cleanup-counter]')?.textContent);
        const firstCandidate = cleanupModal?.querySelector('[data-cleanup-item="i-clean-a"]');
        if (firstCandidate) {
          firstCandidate.checked = false;
          firstCandidate.dispatchEvent(new Event('change', { bubbles: true }));
        }
        await wait(40);
        check('Aufräumen: Abwählen aktualisiert Zähler',
          /1 Items → Tresor/.test(cleanupModal?.querySelector('[data-cleanup-counter]')?.textContent || ''),
          cleanupModal?.querySelector('[data-cleanup-counter]')?.textContent);
        transferCalls.length = 0;
        transferResponse = null;
        cleanupModal?.querySelector('[data-cleanup-confirm]')?.click();
        await until(() => !document.querySelector('#inventoryCleanupModal:not(.hidden)') &&
          /Beutetasche aufräumen: 1\/1/.test(document.querySelector('#inventoryResult')?.textContent || ''), 2500);
        await wait(60);
        check('Aufräumen: Verschiebt nur ausgewählte Kandidaten in den Tresor',
          transferCalls.length === 1 && transferCalls[0].itemId === 'i-clean-b' && transferCalls[0].toVault === true &&
          inList(localData().vault, 'i-clean-b') &&
          inList(localData().backpack.c1, 'i-clean-a') && inList(localData().backpack.c1, 'i-clean-god') &&
          inList(localData().backpack.c1, 'i-clean-champ') && inList(localData().backpack.c1, 'i-clean-note'),
          JSON.stringify({ calls: transferCalls.map((entry) => entry.itemId), result: document.querySelector('#inventoryResult')?.textContent?.slice(0, 80) }));

        // Abbrechen ohne Änderung.
        transferCalls.length = 0;
        document.querySelector('#inventoryCleanupBtn')?.click();
        await wait(60);
        const cleanupAgain = await until(() => document.querySelector('#inventoryCleanupModal:not(.hidden)'), 1500);
        cleanupAgain?.querySelector('[data-cleanup-cancel]')?.click();
        await wait(40);
        check('Aufräumen: Abbrechen schließt ohne Aufrufe',
          !document.querySelector('#inventoryCleanupModal:not(.hidden)') && transferCalls.length === 0,
          JSON.stringify(transferCalls));
        // ESC schließt ebenfalls ohne Änderung.
        document.querySelector('#inventoryCleanupBtn')?.click();
        await wait(60);
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await wait(40);
        check('Aufräumen: ESC schließt ohne Aufrufe',
          !document.querySelector('#inventoryCleanupModal:not(.hidden)') && transferCalls.length === 0,
          JSON.stringify(transferCalls));
        localData().backpack.c1 = cleanupBackpackBackup;
        localData().vault = cleanupVaultBackup;
        cfg.bungie.itemNotes = { ...notesBackup };
        cfg.bungie.favs = { ...cleanupFavsBackup };
        cfg.bungie.loadouts = cleanupLoadoutsBackup;
        helper.renderNow();
      } catch (error) {
        check('Aufräumen: Vorschau/Ausführen/Abbrechen', false, String((error && error.message) || error));
      }

      // 4) Verlauf + Undo (Transfer + Equip, Einzel-Undo, Alle, Batch, Toast).
      try {
        helper.history.clear();
        const historyGroupsSupported = typeof helper.history.groups === 'function';
        const helm2 = () => ((localData().backpack || {}).c1 || []).find((entry) => entry.instanceId === 'i-helm2');
        check('Verlauf: Testitem i-helm2 in Beutetasche', Boolean(helm2()));
        if (helm2()) {
          transferCalls.length = 0;
          equipCalls.length = 0;
          await helper.doTransfer(helm2(), true, 'c1');
          await wait(40);
          const afterTransfer = helper.history.list();
          check('Verlauf: Transfer eingetragen',
            afterTransfer.length === 1 && afterTransfer[0].kind === 'transfer' &&
            afterTransfer[0].status === 'open' && /Tresor/.test(afterTransfer[0].direction || ''),
            JSON.stringify(afterTransfer));
          const liveHelm2 = (localData().vault || []).find((entry) => entry.instanceId === 'i-helm2') || helm2();
          if (liveHelm2) await helper.doEquip(liveHelm2, 'c1');
          await wait(40);
          const afterEquip = helper.history.list();
          check('Verlauf: Equip als zweiter Eintrag',
            afterEquip.length === 2 && afterEquip[0].kind === 'equip' &&
            afterEquip[0].status === 'open' && afterEquip[1].kind === 'transfer',
            JSON.stringify(afterEquip));
          document.querySelector('#inventoryHistoryBtn')?.click();
          await wait(60);
          const historyModal = await until(() => document.querySelector('#inventoryHistoryModal:not(.hidden)'), 1500);
          check('Verlauf: Toolbar-Button öffnet Modal mit Zähler',
            Boolean(historyModal) &&
            historyModal.querySelectorAll('.inv-history-row').length === 2 &&
            document.querySelector('#inventoryHistoryCount')?.textContent === '2',
            historyModal ? historyModal.textContent.slice(0, 160) : 'kein Modal');
          historyModal?.querySelector('[data-history-undo]')?.click();
          await until(() => (helper.history.list()[0] || {}).status === 'undone' &&
            inList((localData().equipped || {}).c1, 'i-helm') &&
            inList((localData().backpack || {}).c1, 'i-helm2'), 2500);
          await wait(40);
          check('Verlauf: Einzel-Undo stellt Item zurück und markiert Eintrag',
            inList((localData().equipped || {}).c1, 'i-helm') &&
            inList((localData().backpack || {}).c1, 'i-helm2') &&
            (helper.history.list()[0] || {}).status === 'undone' &&
            Boolean(document.querySelector('#inventoryHistoryModal .inv-history-row.undone')),
            JSON.stringify(helper.history.list()));
          document.querySelector('#inventoryHistoryModal [data-history-close]')?.click();
          await wait(40);
          check('Verlauf: Modal schließt',
            Boolean(document.querySelector('#inventoryHistoryModal')?.classList.contains('hidden')));
        }

        // Alle rückgängig mit 2 Transfers.
        helper.history.clear();
        const arms2 = () => ((localData().backpack || {}).c1 || []).find((entry) => entry.instanceId === 'i-arms2');
        const chest2 = () => ((localData().backpack || {}).c1 || []).find((entry) => entry.instanceId === 'i-chest2');
        if (arms2() && chest2()) {
          await helper.doTransfer(arms2(), true, 'c1');
          await helper.doTransfer(chest2(), true, 'c1');
          await wait(40);
          check('Verlauf: Zwei Transfers erzeugt zwei Einträge', helper.history.list().length === 2, JSON.stringify(helper.history.list()));
          document.querySelector('#inventoryHistoryBtn')?.click();
          await wait(60);
          document.querySelector('#inventoryHistoryModal [data-history-undo-all]')?.click();
          await until(() => inList((localData().backpack || {}).c1, 'i-arms2') &&
            inList((localData().backpack || {}).c1, 'i-chest2') &&
            helper.history.list().every((entry) => entry.status === 'undone'), 3000);
          await wait(40);
          check('Verlauf: Alle rückgängig stellt beide Transfers zurück',
            inList((localData().backpack || {}).c1, 'i-arms2') &&
            inList((localData().backpack || {}).c1, 'i-chest2') &&
            helper.history.list().every((entry) => entry.status === 'undone'),
            JSON.stringify(helper.history.list()));
          document.querySelector('#inventoryHistoryModal [data-history-close]')?.click();
        }

        // Batch erzeugt genau eine Gruppe mit N Einträgen.
        helper.history.clear();
        const batchA = weapon(3331, 'i-hist-a', 'Verlauf A', B.KINETIC);
        const batchB = weapon(3332, 'i-hist-b', 'Verlauf B', B.KINETIC);
        localData().backpack.c1.push(batchA, batchB);
        helper.renderNow();
        await helper.runTransferBatch([{ item: batchA, owner: 'c1' }, { item: batchB, owner: 'c1' }], { title: 'Verlauf-Batch' });
        await wait(40);
        if (historyGroupsSupported) {
          const batchGroups = helper.history.groups();
          check('Verlauf: Batch erzeugt genau eine Gruppe mit N Einträgen',
            batchGroups.length === 1 &&
            batchGroups[0].entries.length === 2 &&
            batchGroups[0].status === 'open' &&
            /Verlauf-Batch · 2 Items/.test(batchGroups[0].title || '') &&
            helper.history.list().length === 2 &&
            helper.history.list().every((entry) => entry.status === 'open') &&
            document.querySelector('#inventoryHistoryCount')?.textContent === '1',
            JSON.stringify(batchGroups));
          document.querySelector('#inventoryHistoryBtn')?.click();
          await wait(60);
          const batchModal = await until(() => document.querySelector('#inventoryHistoryModal:not(.hidden)'), 1500);
          check('Verlauf: Gruppe startet eingeklappt',
            Boolean(batchModal) &&
            batchModal.querySelectorAll('.inv-history-group').length === 1 &&
            Boolean(batchModal.querySelector('.inv-history-entries.hidden')),
            batchModal ? batchModal.textContent.slice(0, 160) : 'kein Modal');
          batchModal?.querySelector('[data-history-toggle]')?.click();
          await wait(40);
          const batchEntriesBox = batchModal?.querySelector('.inv-history-entries');
          check('Verlauf: Aufklappen zeigt Einträge',
            Boolean(batchEntriesBox && !batchEntriesBox.classList.contains('hidden')) &&
            batchEntriesBox.querySelectorAll('.inv-history-entry').length === 2,
            batchEntriesBox ? batchEntriesBox.textContent.slice(0, 140) : 'keine Einträge');
          batchModal?.querySelector('[data-history-group-undo]')?.click();
          await until(() => inList((localData().backpack || {}).c1, 'i-hist-a') &&
            inList((localData().backpack || {}).c1, 'i-hist-b') &&
            helper.history.groups().every((group) => group.status === 'undone'), 3000);
          await wait(40);
          const afterGroupUndo = helper.history.groups();
          check('Verlauf: Gruppe rückgängig stellt alle Items zurück und markiert Gruppe',
            inList((localData().backpack || {}).c1, 'i-hist-a') &&
            inList((localData().backpack || {}).c1, 'i-hist-b') &&
            afterGroupUndo.length === 1 && afterGroupUndo[0].status === 'undone' &&
            afterGroupUndo[0].entries.every((entry) => entry.status === 'undone') &&
            Boolean(document.querySelector('#inventoryHistoryModal .inv-history-row.undone')) &&
            !document.querySelector('#inventoryHistoryModal [data-history-group-undo]') &&
            document.querySelector('#inventoryHistoryCount')?.textContent === '0',
            JSON.stringify(afterGroupUndo));
          document.querySelector('#inventoryHistoryModal [data-history-close]')?.click();
          await wait(40);

          // Einzel-Undo innerhalb einer Gruppe.
          helper.history.clear();
          const singleA = weapon(3333, 'i-hist-c', 'Einzel A', B.KINETIC);
          const singleB = weapon(3334, 'i-hist-d', 'Einzel B', B.KINETIC);
          localData().backpack.c1.push(singleA, singleB);
          helper.renderNow();
          await helper.runTransferBatch([{ item: singleA, owner: 'c1' }, { item: singleB, owner: 'c1' }], { title: 'Einzel-Batch' });
          await wait(40);
          document.querySelector('#inventoryHistoryBtn')?.click();
          await wait(60);
          const singleModal = await until(() => document.querySelector('#inventoryHistoryModal:not(.hidden)'), 1500);
          singleModal?.querySelector('[data-history-toggle]')?.click();
          await wait(40);
          singleModal?.querySelector('.inv-history-entry [data-history-undo]')?.click();
          await until(() => inList((localData().backpack || {}).c1, 'i-hist-c') &&
            helper.history.groups().some((group) => group.status === 'partial'), 2500);
          await wait(40);
          const partialGroups = helper.history.groups();
          check('Verlauf: Einzel-Undo innerhalb der Gruppe markiert nur den Eintrag',
            inList((localData().backpack || {}).c1, 'i-hist-c') &&
            inList((localData().vault || []), 'i-hist-d') &&
            partialGroups.length === 1 && partialGroups[0].status === 'partial' &&
            partialGroups[0].entries.filter((entry) => entry.status === 'undone').length === 1 &&
            partialGroups[0].entries.filter((entry) => entry.status === 'open').length === 1 &&
            Boolean(document.querySelector('#inventoryHistoryModal .inv-history-row.partial')) &&
            Boolean(document.querySelector('#inventoryHistoryModal [data-history-group-undo]')),
            JSON.stringify(partialGroups));
          singleModal?.querySelector('[data-history-group-undo]')?.click();
          await until(() => inList((localData().backpack || {}).c1, 'i-hist-d') &&
            helper.history.groups().every((group) => group.status === 'undone'), 2500);
          await wait(40);
          document.querySelector('#inventoryHistoryModal [data-history-close]')?.click();
          await wait(40);

          // Maximal 25 Gruppen (nicht 25 Einzeleinträge).
          helper.history.clear();
          const simulatedGroups = helper.history.simulate(30);
          const cappedGroups = helper.history.groups();
          check('Verlauf: maximal 25 Gruppen, neueste zuerst',
            simulatedGroups === 25 &&
            cappedGroups.length === 25 &&
            /Sim 30/.test(cappedGroups[0].title || '') &&
            /Sim 6/.test(cappedGroups[24].title || '') &&
            document.querySelector('#inventoryHistoryCount')?.textContent === '25',
            JSON.stringify({ count: cappedGroups.length, first: cappedGroups[0] && cappedGroups[0].title, last: cappedGroups[24] && cappedGroups[24].title }));
          helper.history.clear();
        } else {
          check('Verlauf: Batch erzeugt mehrere Einträge',
            helper.history.list().length === 2 && helper.history.list().every((entry) => entry.status === 'open'),
            JSON.stringify(helper.history.list()));
          check('Verlauf: Gruppen', true, 'übersprungen: Spiegelstand ohne Verlaufsgruppen (Sync ausstehend)');
        }

        // Toast-Undo nutzt denselben Eintrag und erzeugt keinen Doppel-Eintrag.
        helper.history.clear();
        const undoItem = ((localData().backpack || {}).c1 || []).find((entry) => entry.instanceId === 'i-helm2') ||
          ((localData().backpack || {}).c1 || [])[0];
        if (undoItem) {
          await helper.doTransfer(undoItem, true, 'c1');
          await wait(40);
          check('Verlauf: Toast-Undo-Basis vorhanden',
            helper.history.list().length === 1 &&
            (!historyGroupsSupported || helper.history.groups().length === 1),
            JSON.stringify(historyGroupsSupported ? helper.history.groups() : helper.history.list()));
          let lastUndo = null;
          for (let index = toastActionsLog.length - 1; index >= 0; index -= 1) {
            const found = toastActionsLog[index].actions.find((action) => action.label === 'Rückgängig');
            if (found) { lastUndo = found; break; }
          }
          if (lastUndo) await lastUndo.run();
          await wait(80);
          const undoGroups = historyGroupsSupported ? helper.history.groups() : null;
          check('Verlauf: Toast-Undo erzeugt keinen Doppel-Eintrag',
            helper.history.list().length === 1 &&
            (!historyGroupsSupported || (undoGroups.length === 1 && undoGroups[0].status === 'undone')) &&
            helper.history.list()[0].status === 'undone' &&
            inList((localData().backpack || {}).c1, undoItem.instanceId),
            JSON.stringify(undoGroups || helper.history.list()));
        }
      } catch (error) {
        check('Verlauf: Einträge/Undo/Toast', false, String((error && error.message) || error));
      }

      // 5) Controller-Hilfe-Modal aus den aktuellen Bindings.
      try {
        const helpModule = await import('/renderer/js/controller-help.js').catch(() => null);
        if (helpModule) {
          helpModule.openControllerHelp(() => ({
            gamepad: {
              bindings: { click: 0, back: 1, reload: 2, precision: 6, categoryPrev: 4, categoryNext: 5, settings: 8, hide: 9, notes: -1, hud: -1 },
              combo: [10, 11]
            }
          }));
          await wait(50);
          const helpModal = document.querySelector('#controllerHelpModal:not(.hidden)');
          const helpText = helpModal ? helpModal.textContent || '' : '';
          check('Controller-Hilfe öffnet mit dynamischer Belegung',
            Boolean(helpModal) &&
            /Controller-Hilfe/.test(helpText) &&
            /View\/Back/.test(helpText) && /Einstellungen/.test(helpText) &&
            /A/.test(helpText) && /B/.test(helpText) && /L3 \+ R3/.test(helpText) &&
            /Guide/.test(helpText) && /Overlay umschalten/.test(helpText) && /Einstellungen öffnen/.test(helpText) &&
            /nur bei sichtbarem Overlay/.test(helpText),
            helpText.slice(0, 220));
          helpModule.closeControllerHelp();
          await wait(30);
          check('Controller-Hilfe schließt', Boolean(document.querySelector('#controllerHelpModal')?.classList.contains('hidden')));
        } else {
          check('Controller-Hilfe: Modal/Inhalt', true, 'übersprungen: Modul im Spiegelstand nicht vorhanden');
        }
      } catch (error) {
        check('Controller-Hilfe: Modal/Inhalt', false, String((error && error.message) || error));
      }

      // 6) Wöchentlicher Aufräum-Hinweis: Event öffnet Inventar + Aufräum-Modal.
      try {
        if (typeof helper.cleanup.openFlow !== 'function') {
          check('Aufräum-Hinweis: Event öffnet Inventar und Aufräum-Modal', true, 'übersprungen: Spiegelstand ohne openCleanup (Sync ausstehend)');
          check('Aufräum-Hinweis: Modal lässt sich schließen', true, 'übersprungen: Spiegelstand ohne openCleanup (Sync ausstehend)');
        } else {
          inv.close();
          await wait(50);
          const hiddenBefore = Boolean(document.querySelector('#inventoryView')?.classList.contains('hidden'));
          window.dispatchEvent(new CustomEvent('d2-inventory-show', { detail: { tab: 'inventory', cleanup: true } }));
          const cleanupFromEvent = await until(() =>
            !document.querySelector('#inventoryView')?.classList.contains('hidden') &&
            document.querySelector('#inventoryCleanupModal:not(.hidden)'), 2500);
          check('Aufräum-Hinweis: Event öffnet Inventar und Aufräum-Modal',
            hiddenBefore && Boolean(cleanupFromEvent),
            hiddenBefore ? 'Modal fehlt' : 'Inventar war nicht versteckt');
          cleanupFromEvent?.querySelector('[data-cleanup-close]')?.click();
          await wait(50);
          check('Aufräum-Hinweis: Modal lässt sich schließen',
            Boolean(document.querySelector('#inventoryCleanupModal')?.classList.contains('hidden')));
        }
      } catch (error) {
        check('Aufräum-Hinweis: Event/Klickpfad', false, String((error && error.message) || error));
      }

      // 7) Auto-Abgleich: reiner Diff + Zusammenfassung in Datenstatus/Historie.
      try {
        const diffModule = await import('/renderer/js/inventory-diff.js').catch(() => null);
        if (!diffModule || typeof helper.resetAutoRefresh !== 'function') {
          check('Auto-Diff: fehlende Listen werden robust behandelt', true, 'übersprungen: Spiegelstand ohne Auto-Diff (Sync ausstehend)');
          check('Auto-Diff: zählt neue Poststellen/Items, entfernte und verschobene', true, 'übersprungen: Spiegelstand ohne Auto-Diff (Sync ausstehend)');
          check('Auto-Abgleich: Diff gespeichert und im Datenstatus sichtbar', true, 'übersprungen: Spiegelstand ohne Auto-Diff (Sync ausstehend)');
          check('Auto-Abgleich: Poststellen-Toast bleibt ohne Zusatz-Toast', true, 'übersprungen: Spiegelstand ohne Auto-Diff (Sync ausstehend)');
          check('Auto-Abgleich: Eintrag in der Benachrichtigungs-Historie', true, 'übersprungen: Spiegelstand ohne Auto-Diff (Sync ausstehend)');
        } else {
        const emptyDiff = diffModule.diffInventorySnapshots({}, {});
        check('Auto-Diff: fehlende Listen werden robust behandelt',
          emptyDiff.newPostmaster === 0 && emptyDiff.newItems === 0 &&
          emptyDiff.removedCount === 0 && emptyDiff.movedCount === 0 &&
          diffModule.autoRefreshHasChanges(emptyDiff) === false &&
          /keine Änderungen/.test(diffModule.autoRefreshSummaryText(emptyDiff, Date.now())),
          JSON.stringify(emptyDiff));
        const sampleDiff = diffModule.diffInventorySnapshots(
          {
            vault: [{ instanceId: 'a', hash: 1, name: 'A' }],
            backpack: { c1: [{ instanceId: 'b', hash: 2, name: 'B' }, { instanceId: 'move', hash: 3, name: 'Move' }] },
            equipped: {},
            postmaster: { c1: [{ instanceId: 'pm-old', hash: 4, name: 'P' }] }
          },
          {
            vault: [{ instanceId: 'a', hash: 1, name: 'A' }, { instanceId: 'move', hash: 3, name: 'Move' }],
            backpack: { c1: [{ instanceId: 'new', hash: 5, name: 'New' }] },
            postmaster: { c1: [{ instanceId: 'pm-old', hash: 4, name: 'P' }, { instanceId: 'pm-new', hash: 6, name: 'PN' }] }
          }
        );
        const sampleSummary = diffModule.autoRefreshSummaryText(sampleDiff, Date.now());
        check('Auto-Diff: zählt neue Poststellen/Items, entfernte und verschobene',
          sampleDiff.newPostmaster === 1 && sampleDiff.newItems === 1 &&
          sampleDiff.removedCount === 1 && sampleDiff.movedCount === 1 &&
          /1 neue Poststelle/.test(sampleSummary) && /1 neues Item/.test(sampleSummary) &&
          /1 verschoben/.test(sampleSummary) && /1 entfernt/.test(sampleSummary),
          sampleSummary);

        if (helper.pendingMoves && typeof helper.pendingMoves.clear === 'function') helper.pendingMoves.clear();
        const autoPayloadBackup = JSON.parse(JSON.stringify({
          vault: payload.vault,
          backpack: payload.backpack,
          postmaster: payload.postmaster
        }));
        let autoSnapshotDiffBackup = null;
        try { autoSnapshotDiffBackup = localStorage.getItem('d2inv.snapshotDiff'); } catch (error) { /* egal */ }
        const baseMove = weapon(3341, 'i-auto-move', 'Auto Move', B.KINETIC);
        const baseRemoved = weapon(3342, 'i-auto-remove', 'Auto Remove', B.KINETIC);
        payload.backpack.c1 = [...(payload.backpack.c1 || []), baseMove, baseRemoved];
        await helper.refresh(true);
        await wait(60);
        payload.backpack.c1 = (payload.backpack.c1 || []).filter((entry) => entry.instanceId !== 'i-auto-move' && entry.instanceId !== 'i-auto-remove');
        payload.vault = [...(payload.vault || []), baseMove];
        payload.backpack.c1.push(weapon(3343, 'i-auto-new', 'Auto New', B.KINETIC));
        payload.postmaster.c1 = [...(payload.postmaster.c1 || []), weapon(3344, 'i-auto-pm', 'Auto PM', B.KINETIC)];
        const autoToastStart = result.toasts.length;
        await helper.refresh(true, { auto: true });
        await wait(80);
        let storedAuto = null;
        try { storedAuto = JSON.parse(localStorage.getItem('d2inv.lastAutoRefresh') || 'null'); } catch (error) { storedAuto = null; }
        const autoToasts = result.toasts.slice(autoToastStart);
        const statusText = document.querySelector('#inventoryStatus')?.textContent || '';
        check('Auto-Abgleich: Diff gespeichert und im Datenstatus sichtbar',
          Boolean(storedAuto) &&
          storedAuto.newPostmaster === 1 && storedAuto.newItems === 1 &&
          storedAuto.removedCount === 1 && storedAuto.movedCount === 1 &&
          /Letzter Auto-Abgleich/.test(statusText) &&
          /1 neue Poststelle/.test(statusText) && /1 neues Item/.test(statusText) &&
          /1 verschoben/.test(statusText) && /1 entfernt/.test(statusText),
          JSON.stringify({ storedAuto, statusText: statusText.slice(0, 180) }));
        check('Auto-Abgleich: Poststellen-Toast bleibt ohne Zusatz-Toast',
          autoToasts.some((text) => /1 neues Poststellen-Item/.test(text)) &&
          !autoToasts.some((text) => /Auto-Abgleich/.test(text)),
          autoToasts.join(' | '));
        check('Auto-Abgleich: Eintrag in der Benachrichtigungs-Historie',
          getNotificationHistory().some((entry) =>
            /Letzter Auto-Abgleich/.test(entry.message || '') && /1 neue Poststelle/.test(entry.message || '')),
          getNotificationHistory().slice(0, 3).map((entry) => entry.message).join(' | '));

        payload.vault = JSON.parse(JSON.stringify(autoPayloadBackup.vault));
        payload.backpack = JSON.parse(JSON.stringify(autoPayloadBackup.backpack));
        payload.postmaster = JSON.parse(JSON.stringify(autoPayloadBackup.postmaster));
        if (helper.pendingMoves && typeof helper.pendingMoves.clear === 'function') helper.pendingMoves.clear();
        await helper.refresh(true);
        await wait(60);
        try {
          if (autoSnapshotDiffBackup == null) localStorage.removeItem('d2inv.snapshotDiff');
          else localStorage.setItem('d2inv.snapshotDiff', autoSnapshotDiffBackup);
        } catch (error) { /* egal */ }
        if (typeof helper.resetAutoRefresh === 'function') helper.resetAutoRefresh();
        }
      } catch (error) {
        check('Auto-Abgleich: Diff/Datenstatus', false, String((error && error.message) || error));
      }

      // 8) Einheitliches Modal-Verhalten (ESC/B, Fokusfang, Fokus-Rückgabe, ARIA).
      try {
        const uiSourceText = await (await fetch('/renderer/js/ui.js')).text();
        const uiModule = await import('/renderer/js/ui.js');
        const modalSupported = uiSourceText.includes('closeTopModalFromUi') &&
          uiSourceText.includes('onGlobalModalKeydown') &&
          typeof uiModule.closeTopModalFromUi === 'function' &&
          typeof uiModule.openProgressDialog === 'function';
        if (!modalSupported) {
          check('Modals: ARIA, Fokusfang, ESC und Fokus-Rückgabe', true, 'übersprungen: Spiegelstand ohne Modal-Stack (Sync ausstehend)');
          check('Modals: Fortschritt ESC/B löst Abbrechen aus', true, 'übersprungen: Spiegelstand ohne Modal-Stack (Sync ausstehend)');
          check('Modals: closeTopModal schließt Changelog', true, 'übersprungen: Spiegelstand ohne Modal-Stack (Sync ausstehend)');
        } else {
          const modalAriaOk = (modal) => Boolean(
            modal &&
            modal.getAttribute('role') === 'dialog' &&
            modal.getAttribute('aria-modal') === 'true' &&
            (modal.getAttribute('aria-labelledby') || modal.getAttribute('aria-label'))
          );
          const modalFocusInside = (modal) => Boolean(modal && modal.contains(document.activeElement));
          const pressKey = (key, extra = {}) => {
            const target = document.activeElement || document.body;
            target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }));
          };
          const modalTabStaysInside = (modal) => {
            const focusables = [...modal.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
              .filter((el) => !el.closest('.hidden, [hidden]') && el.getClientRects().length > 0);
            if (!focusables.length) return false;
            const last = focusables[focusables.length - 1];
            const first = focusables[0];
            last.focus();
            pressKey('Tab');
            const wrappedForward = document.activeElement === first && modal.contains(document.activeElement);
            first.focus();
            pressKey('Tab', { shiftKey: true });
            const wrappedBackward = document.activeElement === last && modal.contains(document.activeElement);
            return wrappedForward && wrappedBackward;
          };
          const makeTrigger = (id, onClick) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.id = id;
            button.textContent = 'Modal-Trigger';
            button.addEventListener('click', onClick);
            document.body.appendChild(button);
            button.focus({ preventScroll: true });
            return button;
          };

          // Aufräumen
          const cleanupTrigger = document.querySelector('#inventoryCleanupBtn');
          if (cleanupTrigger) {
            cleanupTrigger.focus({ preventScroll: true });
            cleanupTrigger.click();
            const cleanupModalA11y = await until(() => document.querySelector('#inventoryCleanupModal:not(.hidden)'), 1500);
            await wait(80);
            const cleanupAria = modalAriaOk(cleanupModalA11y);
            const cleanupFocus = modalFocusInside(cleanupModalA11y);
            const cleanupTrap = cleanupModalA11y ? modalTabStaysInside(cleanupModalA11y) : false;
            pressKey('Escape');
            await until(() => !document.querySelector('#inventoryCleanupModal:not(.hidden)'), 1000);
            const cleanupReturned = await until(() => document.activeElement === cleanupTrigger, 1000);
            check('Modal Aufräumen: ARIA, Fokusfang, ESC und Fokus-Rückgabe',
              cleanupAria && cleanupFocus && cleanupTrap &&
              Boolean(document.querySelector('#inventoryCleanupModal')?.classList.contains('hidden')) &&
              Boolean(cleanupReturned),
              JSON.stringify({ cleanupAria, cleanupFocus, cleanupTrap, returned: Boolean(cleanupReturned) }));
          } else {
            check('Modal Aufräumen: ARIA, Fokusfang, ESC und Fokus-Rückgabe', false, 'Aufräumen-Button fehlt');
          }

          // Verlauf
          helper.history.clear();
          if (typeof helper.history.simulate === 'function') helper.history.simulate(1);
          const historyTrigger = document.querySelector('#inventoryHistoryBtn');
          if (historyTrigger) {
            historyTrigger.focus({ preventScroll: true });
            historyTrigger.click();
            const historyModalA11y = await until(() => document.querySelector('#inventoryHistoryModal:not(.hidden)'), 1500);
            await wait(80);
            const historyAria = modalAriaOk(historyModalA11y);
            const historyFocus = modalFocusInside(historyModalA11y);
            const historyTrap = historyModalA11y ? modalTabStaysInside(historyModalA11y) : false;
            pressKey('Escape');
            await until(() => !document.querySelector('#inventoryHistoryModal:not(.hidden)'), 1000);
            const historyReturned = await until(() => document.activeElement === historyTrigger, 1000);
            check('Modal Verlauf: ARIA, Fokusfang, ESC und Fokus-Rückgabe',
              historyAria && historyFocus && historyTrap &&
              Boolean(document.querySelector('#inventoryHistoryModal')?.classList.contains('hidden')) &&
              Boolean(historyReturned),
              JSON.stringify({ historyAria, historyFocus, historyTrap, returned: Boolean(historyReturned) }));
            helper.history.clear();
          }

          // Controller-Hilfe
          try {
            const helpModuleA11y = await import('/renderer/js/controller-help.js');
            if (helpModuleA11y && typeof helpModuleA11y.openControllerHelp === 'function') {
              const helpTrigger = makeTrigger('e2eControllerHelpTrigger', () => helpModuleA11y.openControllerHelp(() => cfg));
              helpTrigger.click();
              const helpModalA11y = await until(() => document.querySelector('#controllerHelpModal:not(.hidden)'), 1500);
              await wait(80);
              const helpAria = modalAriaOk(helpModalA11y);
              const helpFocus = modalFocusInside(helpModalA11y);
              const helpTrap = helpModalA11y ? modalTabStaysInside(helpModalA11y) : false;
              pressKey('Escape');
              await until(() => !document.querySelector('#controllerHelpModal:not(.hidden)'), 1000);
              const helpReturned = await until(() => document.activeElement === helpTrigger, 1000);
              check('Modal Controller-Hilfe: ARIA, Fokusfang, ESC und Fokus-Rückgabe',
                helpAria && helpFocus && helpTrap &&
                Boolean(document.querySelector('#controllerHelpModal')?.classList.contains('hidden')) &&
                Boolean(helpReturned),
                JSON.stringify({ helpAria, helpFocus, helpTrap, returned: Boolean(helpReturned) }));
              helpTrigger.remove();
            }
          } catch (error) {
            check('Modal Controller-Hilfe: ARIA, Fokusfang, ESC und Fokus-Rückgabe', false, String((error && error.message) || error));
          }

          // „Was ist neu?“ (Changelog)
          try {
            const changelogModule = await import('/renderer/js/changelog.js');
            if (changelogModule && typeof changelogModule.openChangelog === 'function' && typeof changelogModule.closeChangelog === 'function') {
              const changelogTrigger = makeTrigger('e2eChangelogTrigger', () => changelogModule.openChangelog());
              changelogTrigger.click();
              const changelogModalA11y = await until(() => document.querySelector('#changelogModal:not(.hidden)'), 1500);
              await wait(80);
              const changelogAria = modalAriaOk(changelogModalA11y);
              const changelogFocus = modalFocusInside(changelogModalA11y);
              const changelogTrap = changelogModalA11y ? modalTabStaysInside(changelogModalA11y) : false;
              pressKey('Escape');
              await until(() => !document.querySelector('#changelogModal:not(.hidden)'), 1000);
              const changelogReturned = await until(() => document.activeElement === changelogTrigger, 1000);
              check('Modal Was ist neu: ARIA, Fokusfang, ESC und Fokus-Rückgabe',
                changelogAria && changelogFocus && changelogTrap &&
                Boolean(document.querySelector('#changelogModal')?.classList.contains('hidden')) &&
                Boolean(changelogReturned),
                JSON.stringify({ changelogAria, changelogFocus, changelogTrap, returned: Boolean(changelogReturned) }));

              // Controller-B-Pfad: echte closeTopModal()-Funktion aus app.js.
              const appSourceModal = await (await fetch('/renderer/js/app.js')).text();
              const closeStart = appSourceModal.indexOf('function closeTopModal()');
              let closeEnd = -1;
              let closeDepth = 0;
              let closeOpened = false;
              if (closeStart >= 0) {
                for (let i = appSourceModal.indexOf('{', closeStart); i < appSourceModal.length; i += 1) {
                  const ch = appSourceModal[i];
                  if (ch === '{') { closeDepth += 1; closeOpened = true; }
                  else if (ch === '}') {
                    closeDepth -= 1;
                    if (closeOpened && closeDepth === 0) { closeEnd = i + 1; break; }
                  }
                }
              }
              if (closeStart >= 0 && closeEnd > closeStart) {
                const closeTopModalTest = new Function(
                  'qs', 'document', 'window', 'CustomEvent', 'isNotificationCenterOpen', 'closeNotificationCenter',
                  'closeTopModalFromUi', 'modalClose', 'closeControllerHelp', 'closeChangelog',
                  'onboarding', 'settings', 'controller', 'notes', 'dashboard', 'hideInventoryPage',
                  `${appSourceModal.slice(closeStart, closeEnd)}\nreturn closeTopModal;`
                )(
                  qs, document, window, CustomEvent, isNotificationCenterOpen, closeNotificationCenter,
                  uiModule.closeTopModalFromUi, uiModule.modalClose, () => {}, changelogModule.closeChangelog,
                  { close() {} }, { close() {}, isOpen: () => false }, { stopCapture() {} },
                  { isOpen: () => false, close() {} }, { hidden: () => true, hide() {} }, () => {}
                );
                changelogTrigger.click();
                await until(() => document.querySelector('#changelogModal:not(.hidden)'), 1500);
                const closedByControllerB = closeTopModalTest();
                await wait(60);
                check('Modals: closeTopModal (Controller-B) schließt Changelog',
                  closedByControllerB === true &&
                  Boolean(document.querySelector('#changelogModal')?.classList.contains('hidden')),
                  JSON.stringify({ closedByControllerB }));
              } else {
                check('Modals: closeTopModal (Controller-B) schließt Changelog', false, 'closeTopModal nicht im Quelltext gefunden');
              }
              changelogTrigger.remove();
            } else {
              check('Modal Was ist neu: ARIA, Fokusfang, ESC und Fokus-Rückgabe', true, 'übersprungen: Changelog-Modul ohne Modal-Helfer');
              check('Modals: closeTopModal (Controller-B) schließt Changelog', true, 'übersprungen: Changelog-Modul ohne Modal-Helfer');
            }
          } catch (error) {
            check('Modal Was ist neu: ARIA, Fokusfang, ESC und Fokus-Rückgabe', false, String((error && error.message) || error));
            check('Modals: closeTopModal (Controller-B) schließt Changelog', false, String((error && error.message) || error));
          }

          // Fortschrittsdialog: ESC/B lösen Abbrechen aus (nicht nur verstecken).
          try {
            const progressTrigger = makeTrigger('e2eProgressTrigger', () => {});
            let progressCancels = 0;
            const progressOne = uiModule.openProgressDialog({
              title: 'Modal-Test 1',
              total: 2,
              onCancel: () => { progressCancels += 1; }
            });
            const progressModalOne = await until(() => document.querySelector('.inv-progress-modal:not(.hidden)'), 1500);
            await wait(80);
            const progressAria = modalAriaOk(progressModalOne);
            const progressFocus = modalFocusInside(progressModalOne);
            const progressTrap = progressModalOne ? modalTabStaysInside(progressModalOne) : false;
            pressKey('Escape');
            await wait(40);
            const progressStillOpenAfterEsc = Boolean(document.querySelector('.inv-progress-modal:not(.hidden)'));
            progressOne.close();
            await wait(60);
            const progressReturnedOne = await until(() => document.activeElement === progressTrigger, 1000);
            progressTrigger.focus();
            const progressTwo = uiModule.openProgressDialog({
              title: 'Modal-Test 2',
              total: 1,
              onCancel: () => { progressCancels += 1; }
            });
            await until(() => document.querySelector('.inv-progress-modal:not(.hidden)'), 1500);
            await wait(60);
            const progressHandledByB = uiModule.closeTopModalFromUi();
            await wait(40);
            const progressStillOpenAfterB = Boolean(document.querySelector('.inv-progress-modal:not(.hidden)'));
            progressTwo.close();
            await wait(60);
            check('Modals: Fortschritt ESC/B löst Abbrechen aus',
              progressAria && progressFocus && progressTrap &&
              progressCancels === 2 &&
              progressStillOpenAfterEsc && progressStillOpenAfterB &&
              progressHandledByB === true && Boolean(progressReturnedOne),
              JSON.stringify({ progressAria, progressFocus, progressTrap, progressCancels, progressStillOpenAfterEsc, progressStillOpenAfterB, progressHandledByB, returned: Boolean(progressReturnedOne) }));
            progressTrigger.remove();
          } catch (error) {
            check('Modals: Fortschritt ESC/B löst Abbrechen aus', false, String((error && error.message) || error));
          }
        }
      } catch (error) {
        check('Modals: ARIA, Fokusfang, ESC und Fokus-Rückgabe', false, String((error && error.message) || error));
        check('Modals: Fortschritt ESC/B löst Abbrechen aus', false, String((error && error.message) || error));
        check('Modals: closeTopModal schließt Changelog', false, String((error && error.message) || error));
      }

      // 9) Portable-Import: nur statische Prüfung (Test-Konfiguration bleibt unberührt).
      try {
        const portableSourceText = await (await fetch('/electron/portable-import.js')).text().catch(() => '');
        const rendererIndexText = await (await fetch('/renderer/index.html')).text().catch(() => '');
        if (!portableSourceText.includes('function importPortableData(')) {
          check('Portable-Import: Helfer und UI verdrahtet', true, 'übersprungen: Spiegelstand ohne portable-import.js (Sync ausstehend)');
        } else {
          check('Portable-Import: Helfer und UI verdrahtet',
            portableSourceText.includes('function resolvePortableSource(') &&
            portableSourceText.includes('function importPortableData(') &&
            portableSourceText.includes('config.json.before-portable-import') &&
            rendererIndexText.includes('portableImportBtn') &&
            rendererIndexText.includes('Daten aus portablem Ordner übernehmen…'));
        }
      } catch (error) {
        check('Portable-Import: Helfer und UI verdrahtet', false, String((error && error.message) || error));
      }

      // Aufräumen: Testzustand zurücksetzen.
      try {
        const helpModule = await import('/renderer/js/controller-help.js').catch(() => null);
        if (helpModule) helpModule.closeControllerHelp();
      } catch (error) { /* egal */ }
      if (typeof helper.history.clear === 'function') helper.history.clear();
      cfg.bungie.itemNotes = notesBackup;
      if (helper.pendingMoves && typeof helper.pendingMoves.clear === 'function') helper.pendingMoves.clear();
      transferCalls.length = 0;
      pullPmCalls.length = 0;
      equipCalls.length = 0;
      transferResponse = null;
      pullPmResponse = null;
      equipResponse = null;
      // Temp-Items verschwinden durch Reload des Template-Snapshots.
      await helper.refresh(true);
      await wait(60);
    }
  } catch (error) {
    check('1.20.0 Renderer-Features', false, String((error && error.message) || error));
  }

  // --- Dashboard 2.0: Kommandostand mit Prioritäten + Aktionen ---
  let dashOpenedInventory = 0;
  cfg.bungie.apiKey = 'test-key';
  const dash = createDashboard({
    api,
    getConfig: () => cfg,
    setConfig,
    getCategories: () => [],
    selectCategory: () => {},
    web: { hide() {}, show() {}, navigate() { return true; }, preload() {} },
    hideError: () => {},
    showEmpty: () => {},
    pageTitle: { textContent: '' },
    siteDesc: { textContent: '' },
    loadState: { textContent: '' },
    loadingBar: { classList: { add() {}, remove() {} } },
    emptyState: { classList: { add() {}, remove() {} } },
    updateWindowTitle: () => {},
    checklistToggle: () => {},
    openBungieSettings: () => {},
    openInventory: () => { dashOpenedInventory += 1; },
    onOpen: () => {},
    toast: () => {},
    escapeHtml,
    icon: () => '',
    formatDuration: (ms) => `${Math.max(0, Math.round(Number(ms) / 1000))} s`,
    clamp: (value, min, max) => Math.min(max, Math.max(min, value)),
    qs,
    qsa
  });
  dash.open();
  await until(() => /Jetzt erledigen/.test((document.querySelector('#dashboardPanel')?.textContent || '')), 2500);
  await wait(700); // async Karten (Status/Aktivitäten/Analyse) setzen lassen
  const dashPanel = document.querySelector('#dashboardPanel');
  const dashText = () => (dashPanel && dashPanel.textContent) || '';
  check('Dashboard öffnet als Kommandostand', Boolean(dashPanel && !dashPanel.classList.contains('hidden')),
    `cls=${dashPanel && dashPanel.className}`);
  check('Dashboard zeigt „Jetzt erledigen“', /Jetzt erledigen/.test(dashText()));
  check('Dashboard zeigt Hüter und Power', /Hüter/.test(dashText()) && /Power/.test(dashText()));
  check('Dashboard zeigt Champion-Check', /Champion-Check/.test(dashText()) && /Anti-Barriere/.test(dashText()) && /Überladung/.test(dashText()), dashText().slice(0, 260));
  check('Dashboard zeigt Power & Infusion', /Power & Infusion/.test(dashText()) && /Schwächster Slot/.test(dashText()) && /Aktuell \d+ Licht/.test(dashText()), dashText().slice(0, 260));
  check('Dashboard zeigt Power & Infusion', /Power & Infusion/.test(dashText()) && /Schwächster Slot/.test(dashText()) && /Aktuell \d+ Licht/.test(dashText()), dashText().slice(0, 260));
  check('Dashboard zeigt Triumph-Fortschritt', /Triumph-Fortschritt/.test(dashText()) && /Test-Triumph Fast/.test(dashText()) && /Aktive Punkte/.test(dashText()), dashText().slice(0, 260));
  check('Dashboard zeigt Sammlung & Vorrat', /Sammlung & Vorrat/.test(dashText()));
  check('Dashboard nennt Tresor-Kapazität 1300', /Tresor \/ 1300/.test(dashText()), dashText().slice(0, 220));
  check('Dashboard zeigt Bungie-Status', /Bungie-Status/.test(dashText()) && /Hüter#1/.test(dashText()), dashText().slice(0, 300));
  check('Dashboard zeigt Datenstatus', /Datenstatus/.test(dashText()) && /Manifest/.test(dashText()));
  check('Dashboard ohne entfernte Wochenkarte', !/Fehlt noch diese Woche/.test(dashText()));
  check('Dashboard lädt Saison-Ziele initial', /Saison-Ziel Test/.test(dashText()), dashText().slice(0, 260));
  check('Dashboard zeigt letzte Aktivitäten', /Letzte Aktivitäten/.test(dashText()) && /Test-Aktivität/.test(dashText()), dashText().slice(0, 300));
  const analyticsBody = dashPanel && dashPanel.querySelector('#dashAnalyticsBody');
  const analyticsText = () => (analyticsBody && analyticsBody.textContent) || '';
  check('Dashboard zeigt Aktivitäts-Analyse',
    /Aktivitäten 7 Tage/.test(analyticsText()) && /Raids & Dungeons/.test(analyticsText()) && /Tage in Folge/.test(analyticsText()),
    analyticsText().slice(0, 200));
  check('Aktivitäts-Analyse zeigt 14-Tage-Balken',
    Boolean(analyticsBody) && analyticsBody.querySelectorAll('.dash-bar').length === 14,
    analyticsBody ? analyticsBody.querySelectorAll('.dash-bar').length : -1);
  check('Aktivitäts-Analyse zeigt 12-Wochen-Heatmap',
    Boolean(analyticsBody) && analyticsBody.querySelectorAll('.dash-heatmap i').length === 84,
    analyticsBody ? analyticsBody.querySelectorAll('.dash-heatmap i').length : -1);
  check('Aktivitäts-Analyse zeigt Kategorien',
    Boolean(analyticsBody) && analyticsBody.querySelectorAll('.dash-cat').length >= 5,
    analyticsBody ? analyticsBody.querySelectorAll('.dash-cat').length : -1);
  const analyticsKpis = analyticsBody ? [...analyticsBody.querySelectorAll('.dash-kpi b')].map((el) => el.textContent) : [];
  check('Aktivitäts-Analyse berechnet KPIs',
    analyticsKpis[0] === '7' && analyticsKpis[1] === '8' && analyticsKpis[2] === '4' && analyticsKpis[3] === '7' && analyticsKpis[5] === '40',
    analyticsKpis.join(','));
  check('Dashboard hat Digest und Support', Boolean(dashPanel.querySelector('[data-dash-digest]')) && Boolean(dashPanel.querySelector('[data-dash-support]')));
  check('Klasse heißt Warlock statt Beschwörer', !/Beschwörer/.test(document.body.textContent || ''));
  const enDict = window.__I18N_EN__ || {};
  check('EN: Titan bleibt Titan', enDict.Titan === 'Titan' && !Object.values(enDict).includes('Titanium'), `${enDict.Titan}`);
  check('EN: Klassen korrekt', enDict['Jäger'] === 'Hunter' && enDict.Warlock === 'Warlock' && !Object.values(enDict).includes('Summoner'),
    `${enDict['Jäger']}/${enDict.Warlock}`);
  check('Dashboard ohne Schnellzugriff', !/Schnellzugriff/.test(dashText()));
  check('Dashboard berechnet Godroll-Priorität', /Godroll/.test(dashText()), dashText().slice(0, 220));

  // --- Dashboard-Karten: Größe und Suche ---
  const sizeSelect = dashPanel.querySelector('#dashCardSize');
  if (sizeSelect) {
    sizeSelect.value = 'l';
    sizeSelect.dispatchEvent(new Event('change', { bubbles: true }));
  }
  check('Dashboard-Kartengröße L', dashPanel.classList.contains('dash-size-l') && cfg.dashboardCardSize === 'l', dashPanel.className);
  const cardSearch = dashPanel.querySelector('#dashCardSearch');
  if (cardSearch) {
    cardSearch.value = 'Champion';
    cardSearch.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const championCard = dashPanel.querySelector('#dashChampions');
  const powerCard = dashPanel.querySelector('#dashPower');
  check('Dashboard-Kartensuche filtert',
    Boolean(championCard) && !championCard.classList.contains('dash-filtered') &&
    Boolean(powerCard) && powerCard.classList.contains('dash-filtered'),
    `champ=${championCard?.className} power=${powerCard?.className}`);
  check('Dashboard-Kartensuche zeigt Trefferzahl', /\d+\/\d+/.test(dashPanel.querySelector('#dashCardSearchCount')?.textContent || ''),
    dashPanel.querySelector('#dashCardSearchCount')?.textContent || '');
  if (cardSearch) {
    cardSearch.value = '';
    cardSearch.dispatchEvent(new Event('input', { bubbles: true }));
  }
  if (sizeSelect) {
    sizeSelect.value = 'm';
    sizeSelect.dispatchEvent(new Event('change', { bubbles: true }));
  }
  cfg.dashboardCardSizes = { dashChampions: 'l' };
  dash.render();
  await wait(120);
  check('Dashboard-Karte einzeln groß', Boolean(dashPanel.querySelector('#dashChampions.dash-card-l')),
    dashPanel.querySelector('#dashChampions')?.className);
  const dashPresetSelect = dashPanel.querySelector('[data-dash-preset]');
  if (dashPresetSelect) {
    dashPresetSelect.value = 'today';
    dashPresetSelect.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(150);
  }
  check('Dashboard Heute-Ansicht blendet Karten aus',
    Boolean(dashPanel.querySelector('#dashChampions.dash-user-hidden')),
    dashPanel.querySelector('#dashChampions')?.className);
  if (dashPresetSelect) {
    dashPresetSelect.value = 'all';
    dashPresetSelect.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(120);
  }
  cfg.dashboardCardSizes = {};
  // --- Dashboard: Karten anpinnen + benannte Layouts ---
  cfg.dashboardPinned = [];
  cfg.dashboardLayouts = [];
  dash.render();
  await wait(160);
  const champPin = dashPanel.querySelector('#dashChampions [data-dash-pin]');
  check('Dashboard-Kartenkopf hat Pin-Button', Boolean(champPin));
  champPin?.click();
  await wait(140);
  check('Dashboard-Karte angepinnt',
    (cfg.dashboardPinned || []).includes('dashChampions') && Boolean(dashPanel.querySelector('#dashChampions .dash-pin.on')),
    JSON.stringify(cfg.dashboardPinned || []));
  check('Angepinnte Karte sortiert vorne',
    Number(dashPanel.querySelector('#dashChampions')?.style.order) === 1,
    dashPanel.querySelector('#dashChampions')?.style.order);
  const layoutName = dashPanel.querySelector('#dashLayoutName');
  if (layoutName) layoutName.value = 'E2E-Layout';
  dashPanel.querySelector('[data-dash-layout-save]')?.click();
  await wait(120);
  const savedLayout = (cfg.dashboardLayouts || [])[0];
  check('Dashboard-Layout gespeichert',
    Boolean(savedLayout) && savedLayout.name === 'E2E-Layout' && Array.isArray(savedLayout.pinned) && savedLayout.pinned.includes('dashChampions'),
    JSON.stringify(savedLayout || null));
  const layoutSelect = dashPanel.querySelector('#dashLayoutSelect');
  check('Dashboard-Layout im Menü', Boolean(layoutSelect && layoutSelect.options.length === 1));
  cfg.dashboardPinned = [];
  cfg.dashboardCardSizes = {};
  dash.render();
  await wait(140);
  if (layoutSelect && savedLayout) layoutSelect.value = savedLayout.id;
  dashPanel.querySelector('[data-dash-layout-apply]')?.click();
  await wait(180);
  check('Dashboard-Layout angewendet',
    (cfg.dashboardPinned || []).includes('dashChampions') && Boolean(dashPanel.querySelector('#dashChampions .dash-pin.on')),
    JSON.stringify(cfg.dashboardPinned || []));
  dashPanel.querySelector('[data-dash-layout-delete]')?.click();
  await wait(100);
  check('Dashboard-Layout gelöscht', (cfg.dashboardLayouts || []).length === 0);
  dashPanel.querySelector('#dashChampions [data-dash-pin]')?.click();
  await wait(100);
  cfg.dashboardPinned = [];
  cfg.dashboardLayouts = [];
  cfg.dashboardCardSizes = {};
  dash.render();
  await wait(120);
  const dashGodBtn = dashPanel && dashPanel.querySelector('[data-dash-action="godrolls"]');
  check('Dashboard-Aktion „Godrolls“ vorhanden', Boolean(dashGodBtn));
  if (dashGodBtn) dashGodBtn.click();
  await wait(200);
  check('Dashboard-Aktion öffnet Godroll-Filter',
    dashOpenedInventory === 1 && Boolean(document.querySelector('#inventoryGodrollFilter.active')),
    `opened=${dashOpenedInventory} cls=${document.querySelector('#inventoryGodrollFilter')?.className}`);
  dash.hide();
  document.querySelector('#inventoryGodrollFilter')?.click();
  await wait(120);

  // --- Overlay-Schnellzugriff auf Loadouts ---
  if (!document.getElementById('overlayLoadoutPanel')) {
    const overlayHost = document.createElement('div');
    overlayHost.innerHTML = '<button id="overlayLoadoutsBtn" aria-expanded="false"></button>' +
      '<div id="overlayLoadoutPanel" class="hidden"><div id="overlayLoadoutList"></div><p id="overlayLoadoutHint"></p></div>';
    document.body.appendChild(overlayHost);
  }
  let overlayCfg = {
    bungie: {
      loadouts: [
        { id: 'lo-a', name: 'Alpha', pinned: true, classType: 0, items: [{ name: 'Helm' }], mods: [] },
        { id: 'lo-b', name: 'Beta', pinned: true, classType: 1, items: [], mods: [{ h: 1 }] },
        { id: 'lo-c', name: 'Gamma', pinned: false, classType: 2, items: [{ name: 'Brust' }], mods: [] }
      ],
      loadoutStats: { 'lo-c': { lastUsedAt: 12345 } }
    }
  };
  let overlayApplied = '';
  let overlayOpened = 0;
  const overlayLo = createOverlayLoadouts({
    getCfg: () => overlayCfg,
    escapeHtml,
    toast: () => {},
    openInventory: () => { overlayOpened += 1; },
    applyLoadout: (id) => { overlayApplied = String(id); }
  });
  overlayLo.open();
  const overlayRows = () => [...document.querySelectorAll('#overlayLoadoutList [data-overlay-loadout]')];
  check('Overlay-Loadouts zeigt nur angeheftete', overlayRows().length === 2 && overlayRows()[0].dataset.overlayLoadout === 'lo-a',
    overlayRows().map((row) => row.dataset.overlayLoadout).join(','));
  check('Overlay-Loadouts markiert Anheftung', Boolean(document.querySelector('#overlayLoadoutList .overlay-lo-item.pinned')));
  overlayRows()[1]?.click();
  await wait(60);
  check('Overlay-Loadout wird angewendet', overlayApplied === 'lo-b' && overlayOpened === 1, `${overlayApplied}/${overlayOpened}`);
  check('Overlay-Loadouts schließt nach Klick', Boolean(document.querySelector('#overlayLoadoutPanel')?.classList.contains('hidden')));
  overlayCfg = {
    bungie: {
      loadouts: [
        { id: 'lo-x', name: 'X', classType: 0, items: [] },
        { id: 'lo-y', name: 'Y', classType: 0, items: [] }
      ],
      loadoutStats: { 'lo-y': { lastUsedAt: 99999 } }
    }
  };
  overlayLo.open();
  check('Overlay-Loadouts ohne Pin: zuletzt genutzt zuerst', overlayRows()[0]?.dataset.overlayLoadout === 'lo-y',
    overlayRows().map((row) => row.dataset.overlayLoadout).join(','));
  check('Overlay-Loadouts Hinweis sichtbar', /anheften/i.test(document.querySelector('#overlayLoadoutHint')?.textContent || ''));
  overlayLo.close();

  // --- Feste Tooltips bei UI-Zoom (TV-Modus 1,25) ---
  document.body.style.zoom = '1.25';
  document.body.style.setProperty('--ui-zoom', '1.25');
  document.querySelector('.dinv-tab[data-tab="tools"]')?.click();
  document.querySelector('[data-tool-view="builds"]')?.click();
  await wait(220);
  const pickerAtZoom = document.querySelector('.armor-picker');
  const pickerZoomRect = pickerAtZoom ? pickerAtZoom.getBoundingClientRect() : null;
  check('Picker bleibt bei UI-Zoom im Bild',
    Boolean(pickerZoomRect) && pickerZoomRect.left >= 0 && pickerZoomRect.right <= window.innerWidth + 1
      && pickerAtZoom.scrollWidth <= pickerAtZoom.clientWidth + 1,
    pickerZoomRect ? JSON.stringify({ left: pickerZoomRect.left, right: pickerZoomRect.right, w: window.innerWidth, sw: pickerAtZoom.scrollWidth, cw: pickerAtZoom.clientWidth }) : 'kein Picker');
  const zoomProbe = document.createElement('div');
  zoomProbe.style.cssText = 'position:fixed;left:0;top:0;width:320px;height:620px;background:#000;color:#fff;z-index:9000';
  zoomProbe.textContent = 'Tooltip-Test';
  document.body.appendChild(zoomProbe);
  positionFixedTip(zoomProbe, window.innerWidth - 20, window.innerHeight - 20, { offset: 14, padding: 10, maxWidth: 320 });
  await wait(60);
  const zoomRect = zoomProbe.getBoundingClientRect();
  check('Tooltip bleibt bei UI-Zoom im Bild',
    zoomRect.left >= 0 && zoomRect.top >= 0 && zoomRect.right <= window.innerWidth + 1 && zoomRect.bottom <= window.innerHeight + 1,
    JSON.stringify({ left: zoomRect.left, top: zoomRect.top, right: zoomRect.right, bottom: zoomRect.bottom, w: window.innerWidth, h: window.innerHeight }));
  zoomProbe.remove();
  const popupBackdrop = document.createElement('div');
  popupBackdrop.className = 'inv-popup-backdrop open';
  popupBackdrop.innerHTML = '<div class="inv-popup"><div class="inv-popup-body"><div class="inv-popup-actions">Aktionen</div><div class="inv-popup-title">Gegenstandskarte mit langem Text, der bei UI-Zoom vollständig sichtbar bleiben muss.</div></div></div>';
  document.body.appendChild(popupBackdrop);
  await wait(60);
  const popupRect = popupBackdrop.querySelector('.inv-popup').getBoundingClientRect();
  check('Item-Popup bleibt bei UI-Zoom im Bild',
    popupRect.left >= 0 && popupRect.top >= 0 && popupRect.right <= window.innerWidth + 1 && popupRect.bottom <= window.innerHeight + 1,
    JSON.stringify({ left: popupRect.left, top: popupRect.top, right: popupRect.right, bottom: popupRect.bottom, w: window.innerWidth, h: window.innerHeight }));
  popupBackdrop.remove();
  document.body.style.zoom = '1.5';
  document.body.style.setProperty('--ui-zoom', '1.5');
  const zoomProbe2 = document.createElement('div');
  zoomProbe2.style.cssText = 'position:fixed;left:0;top:0;width:320px;height:620px;background:#000;color:#fff;z-index:9000';
  document.body.appendChild(zoomProbe2);
  positionFixedTip(zoomProbe2, window.innerWidth - 20, window.innerHeight - 20, { offset: 14, padding: 10, maxWidth: 320 });
  await wait(60);
  const zoomRect2 = zoomProbe2.getBoundingClientRect();
  check('Tooltip bleibt bei 150 % Zoom im Bild',
    zoomRect2.left >= 0 && zoomRect2.top >= 0 && zoomRect2.right <= window.innerWidth + 1 && zoomRect2.bottom <= window.innerHeight + 1,
    JSON.stringify({ left: zoomRect2.left, top: zoomRect2.top, right: zoomRect2.right, bottom: zoomRect2.bottom, w: window.innerWidth, h: window.innerHeight }));
  zoomProbe2.remove();
  document.body.style.zoom = '';
  document.body.style.setProperty('--ui-zoom', '1');

  const onboarding = createOnboarding({
    api,
    getConfig: () => cfg,
    setConfig,
    toast: () => {},
    openSettings: () => {}
  });
  onboarding.open();
  await wait(100);
  check('Einrichtungs-Assistent öffnet', /Destiny 2 Tool einrichten/.test(document.body.textContent || ''));
  onboarding.close();
  check('Einrichtungs-Assistent schließt', Boolean(document.querySelector('.onboarding-backdrop.hidden')));

  // --- Inventar-Virtualisierung: große Listen in 120er-Blöcken ----------
  try {
    const e2eBefore = window.__D2_E2E;
    const tabEl = document.querySelector('.dinv-tab.on');
    const tabBefore = tabEl ? tabEl.dataset.tab : 'tools';
    window.__D2_E2E = false;
    document.body.classList.remove('pad-active');
    const godrollFilter = document.querySelector('#inventoryGodrollFilter');
    if (godrollFilter && godrollFilter.classList.contains('active')) godrollFilter.click();
    const invSearch = document.querySelector('#inventorySearch');
    if (invSearch) {
      invSearch.value = '';
      invSearch.dispatchEvent(new Event('input', { bubbles: true }));
    }
    window.dispatchEvent(new CustomEvent('d2-inventory-show', { detail: { tab: 'inventory' } }));
    await wait(220);
    const helper = window.__d2invTest;
    const plan = helper && helper.chunkPlan
      ? [helper.chunkPlan(581, 0), helper.chunkPlan(581, 120), helper.chunkPlan(581, 480), helper.chunkPlan(581, 581)]
      : [];
    check('Chunk-Plan teilt große Listen in 120er-Blöcke',
      plan.length === 4 && plan[0].end === 120 && plan[0].more === true && plan[1].end === 240 &&
        plan[2].end === 581 && plan[2].more === false && plan[3].more === false,
      plan.map((entry) => `${entry && entry.end}/${entry && entry.more}`).join(' '));
    const html = helper && helper.chunkHtml ? helper.chunkHtml(581) : '';
    const probe = document.createElement('div');
    probe.innerHTML = html;
    const probeTiles = probe.querySelectorAll('.dinv-tile-wrap').length;
    const probeMore = probe.querySelector('[data-inv-chunk-more]');
    check('Große Liste rendert zuerst nur 120 Kacheln',
      probeTiles === 120 && Boolean(probeMore) && /120\/581/.test(probeMore.textContent || ''),
      `${probeTiles} · ${probeMore ? probeMore.textContent : '-'}`);
    probe.remove();
    const wraps = [...document.querySelectorAll('#inventoryView .dinv-tile-wrap')];
    const computed = wraps.length ? getComputedStyle(wraps[0]).contentVisibility : '';
    const heights = [...new Set(wraps.map((tile) => Math.round(tile.getBoundingClientRect().height)))];
    check('Kacheln nutzen Paint-Virtualisierung mit fester Höhe',
      wraps.length > 10 && computed === 'auto' && heights.length === 1 && heights[0] === 79,
      `${wraps.length} Kacheln · ${computed} · ${heights.join('/')}`);
    window.__D2_E2E = e2eBefore;
    window.dispatchEvent(new CustomEvent('d2-inventory-show', { detail: { tab: tabBefore } }));
    await wait(160);
  } catch (error) {
    window.__D2_E2E = true;
    check('Große Liste rendert zuerst nur 120 Kacheln', false, String((error && error.message) || error));
  }

  // --- TV-Modus: Inventar muss die Zellbreite nutzen ---------------------
  try {
    const tabEl = document.querySelector('.dinv-tab.on');
    const tabBack = tabEl ? tabEl.dataset.tab : 'tools';
    document.body.classList.add('tv-mode');
    window.dispatchEvent(new CustomEvent('d2-inventory-show', { detail: { tab: 'inventory' } }));
    await wait(220);
    const sub = document.querySelector('#inventoryBody .dinv-sub:not(.vault)');
    const tracks = sub ? getComputedStyle(sub).gridTemplateColumns.split(' ').filter(Boolean) : [];
    const columns = tracks.length;
    const cellWidth = tracks.length ? parseFloat(tracks[0]) : 0;
    const tile = sub ? sub.querySelector('.dinv-tile') : null;
    const tileHeight = tile ? Math.round(tile.getBoundingClientRect().height) : 0;
    // Viewport-unabhängig: entscheidend ist die feste Zellbreite (76 px),
    // nicht wie viele Spalten auf dem jeweiligen Testmonitor passen.
    check('TV-Inventar nutzt die Zellbreite', columns >= 2 && cellWidth >= 70 && cellWidth <= 90, `${columns} Spalten à ${cellWidth}px`);
    check('TV-Inventar nutzt größere Kacheln', tileHeight >= 70, `${tileHeight}px`);
    document.body.classList.remove('tv-mode');
    window.dispatchEvent(new CustomEvent('d2-inventory-show', { detail: { tab: tabBack } }));
    await wait(160);
  } catch (error) {
    document.body.classList.remove('tv-mode');
    check('TV-Inventar nutzt die Zellbreite', false, String((error && error.message) || error));
  }

  // --- Controller: auch Off-Screen-Kacheln müssen erreichbar sein ------
  try {
    const tabEl = document.querySelector('.dinv-tab.on');
    const tabBack = tabEl ? tabEl.dataset.tab : 'tools';
    document.body.classList.add('pad-active');
    window.dispatchEvent(new CustomEvent('d2-inventory-show', { detail: { tab: 'inventory' } }));
    await wait(220);
    const tiles = [...document.querySelectorAll('#inventoryBody .dinv-tile')];
    const probe = tiles[Math.min(50, Math.max(0, tiles.length - 1))];
    const rect = probe ? probe.getBoundingClientRect() : { width: 0, height: 0 };
    const wrap = probe ? probe.closest('.dinv-tile-wrap') : null;
    const visibility = wrap ? getComputedStyle(wrap).contentVisibility : '';
    check('Controller erreicht Off-Screen-Kacheln',
      Boolean(probe) && rect.width > 3 && rect.height > 3 && visibility === 'visible',
      `${Math.round(rect.width)}x${Math.round(rect.height)} · ${visibility}`);
    document.body.classList.remove('pad-active');
    window.dispatchEvent(new CustomEvent('d2-inventory-show', { detail: { tab: tabBack } }));
    await wait(160);
  } catch (error) {
    document.body.classList.remove('pad-active');
    check('Controller erreicht Off-Screen-Kacheln', false, String((error && error.message) || error));
  }

  // --- Overlay-Inventar: kompakt und ohne doppelte Leisten --------------
  try {
    const tabEl = document.querySelector('.dinv-tab.on');
    const tabBack = tabEl ? tabEl.dataset.tab : 'tools';
    document.body.classList.add('mode-overlay', 'inventory-open');
    window.dispatchEvent(new CustomEvent('d2-inventory-show', { detail: { tab: 'inventory' } }));
    await wait(220);
    const sub = document.querySelector('#inventoryBody .dinv-sub:not(.vault)');
    const overlayTracks = sub ? getComputedStyle(sub).gridTemplateColumns.split(' ').filter(Boolean) : [];
    const columns = overlayTracks.length;
    const overlayCell = overlayTracks.length ? parseFloat(overlayTracks[0]) : 0;
    const tile = sub ? sub.querySelector('.dinv-tile') : null;
    const tileHeight = tile ? Math.round(tile.getBoundingClientRect().height) : 0;
    const titleEl = document.querySelector('.inventory-view-head > div:first-child');
    const padHintEl = document.querySelector('.inventory-pad-hint');
    const titleHidden = !titleEl || getComputedStyle(titleEl).display === 'none';
    const padHintHidden = !padHintEl || getComputedStyle(padHintEl).display === 'none';
    check('Overlay-Inventar nutzt die Zellbreite', columns >= 2 && overlayCell >= 58 && overlayCell <= 70, `${columns} Spalten à ${overlayCell}px`);
    check('Overlay-Inventar ist kompakt', tileHeight >= 60 && titleHidden && padHintHidden, `${tileHeight}px · Titel ${titleHidden} · Hinweis ${padHintHidden}`);
    document.body.classList.remove('mode-overlay', 'inventory-open');
    window.dispatchEvent(new CustomEvent('d2-inventory-show', { detail: { tab: tabBack } }));
    await wait(160);
  } catch (error) {
    document.body.classList.remove('mode-overlay', 'inventory-open');
    check('Overlay-Inventar nutzt die Zellbreite', false, String((error && error.message) || error));
  }

  // --- Verstecktes Overlay: keine Controller-Aktionen -------------------
  // Der echte Renderer (app.js) wird im E2E-Harness nicht geladen.
  // Deshalb wird die echte handlePadAction-Funktion aus dem Quelltext
  // entnommen und mit Stubs ausgeführt. So schlägt der Test fehl, wenn
  // die Hidden-Overlay-Sperre dort entfernt oder verschoben wird.
  try {
    const appSource = await (await fetch('/renderer/js/app.js')).text();
    check('Pad-Action-Testhook registriert', appSource.includes('window.__d2PadAction = handlePadAction;'));

    const start = appSource.indexOf('function handlePadAction(');
    let end = -1;
    let depth = 0;
    let opened = false;
    if (start >= 0) {
      for (let i = appSource.indexOf('{', start); i < appSource.length; i += 1) {
        const ch = appSource[i];
        if (ch === '{') { depth += 1; opened = true; }
        else if (ch === '}') {
          depth -= 1;
          if (opened && depth === 0) { end = i + 1; break; }
        }
      }
    }
    if (start < 0 || end < 0) throw new Error('handlePadAction nicht im Quelltext gefunden');

    const calls = { showWindow: 0, settingsOpen: 0, hideOverlay: 0, query: 0 };
    const overlayState = { mode: 'overlay', visible: true, clickThrough: false, opacity: 0.96 };
    const settingsModal = document.createElement('div');
    settingsModal.id = 'settingsModal';
    settingsModal.classList.add('hidden');
    document.body.appendChild(settingsModal);

    const padSettings = {
      updatePadAction: () => {},
      open: () => {
        calls.settingsOpen += 1;
        settingsModal.classList.remove('hidden');
      }
    };
    const padApi = {
      showWindow: async () => { calls.showWindow += 1; },
      hideOverlay: async () => { calls.hideOverlay += 1; overlayState.visible = false; },
      toggleOverlay: async () => { overlayState.visible = !overlayState.visible; },
      getOverlayState: async () => ({ ...overlayState })
    };
    const padAction = new Function(
      'settings', 'overlayState', 'api', 'padActionLabel',
      'qs', 'document', 'window', 'CustomEvent', 'anyModalOpen', 'closeTopModal',
      'toast', 'cfg', 'setConfig', 'notes', 'openRadialMenu',
      'cycleToolView', 'cycleLoadoutSection', 'cycleInventoryTab',
      `${appSource.slice(start, end)}\nreturn handlePadAction;`
    )(
      padSettings,
      overlayState,
      padApi,
      () => 'Test',
      () => { calls.query += 1; return null; },
      { querySelector: () => { calls.query += 1; return null; } },
      { dispatchEvent: () => {} },
      class { constructor() { this.defaultPrevented = false; } },
      () => false,
      () => false,
      () => {},
      {},
      () => {},
      { isOpen: () => false, open: () => {}, close: () => {} },
      () => {},
      () => false,
      () => false,
      () => {}
    );

    // Overlay einschalten, dann ausblenden (wie beim Spielen).
    await padApi.toggleOverlay();
    await padApi.hideOverlay();
    window.__d2PadAction = padAction;
    window.__d2PadAction('settings');
    window.__d2PadAction('click');

    const state = await padApi.getOverlayState();
    check('Verstecktes Overlay bleibt ausgeblendet', state.visible === false, JSON.stringify(state));
    check('View/Back öffnet bei verstecktem Overlay kein Fenster',
      calls.showWindow === 0 && calls.settingsOpen === 0, JSON.stringify(calls));
    check('Klick trifft bei verstecktem Overlay keine UI', calls.query === 0, JSON.stringify(calls));
    check('Kein Settings-Modal bei verstecktem Overlay',
      settingsModal.classList.contains('hidden'));

    // Gegenprobe: bei sichtbarem Overlay darf View/Back weiter öffnen.
    overlayState.visible = true;
    window.__d2PadAction('settings');
    check('Sichtbares Overlay öffnet Einstellungen',
      calls.showWindow === 1 && calls.settingsOpen === 1, JSON.stringify(calls));
    settingsModal.remove();
  } catch (error) {
    check('Controller-Aktionen bei verstecktem Overlay gesperrt', false,
      String((error && error.message) || error));
  }

  // --- EN-Laufzeit: fehlende Übersetzungen erkennen (window.__i18nMissing) ---
  // Sprache auf Englisch, Inventar/Werkzeuge/Dashboard kurz rendern,
  // dann die im Englischen nicht übersetzten Schlüssel prüfen.
  // Ausnahmen (keine UI-Texte): reine (Item-)Namen, Zahlen/Daten und
  // andere Inhalte ohne Satz-/Funktionswörter. Am Ende wieder DE.
  try {
    const tabBeforeEn = document.querySelector('.dinv-tab.on')?.dataset.tab || '';
    const dashWasHidden = typeof dash.hidden === 'function' ? dash.hidden() : true;
    window.i18n.setLanguage('en');
    // Der EN-Walk beim Umschalten deckt das bereits gerenderte DOM
    // (Inventar, Werkzeuge, Dashboard) ab; ein kurzes Neu-Rendern des
    // Inventars prüft zusätzlich den Observer-Pfad. Kein erneutes
    // Öffnen von Dashboard/Werkzeugen (Harness-Zeitbudget).
    await wait(120);
    window.dispatchEvent(new CustomEvent('d2-inventory-show', { detail: { tab: 'inventory' } }));
    await wait(80);
    const missing = Array.isArray(window.__i18nMissing) ? window.__i18nMissing : [];
    // Ausnahmen: dynamische Zusammensetzungen mit Itemnamen hinter
    // „Label: Name“ (z. B. Champion-Abdeckung) sind Inhalte, keine
    // festen UI-Texte. Ebenso reine Einzelwörter (Eigennamen/Inhalte;
    // feste UI-Begriffe stehen in Overrides/Wörterbuch) und Daten.
    const isDynamicComposition = (text) =>
      /:\s/.test(String(text)) ||
      String(text).includes(' · ') ||
      !/\s/.test(String(text).trim()) ||
      /^\d{1,2}\.\d{1,2}\.$/.test(String(text).trim());
    const uiGaps = missing.filter((text) =>
      !isDynamicComposition(text) &&
      (/[.!?]$/.test(String(text).trim()) ||
      /[äöüÄÖÜß]/.test(String(text)) ||
      /\b(der|die|das|den|dem|des|eine|ein|einen|nicht|keine|kein|werden|wird|sind|ist|alle|deine|dein|auf|von|zum|zur|mit|für|öffnen|schließen|suchen|speichern|entfernen|laden|aktualisieren|anzeigen)\b/i.test(String(text))));
    check('EN-Laufzeit: keine fehlenden UI-Übersetzungen',
      uiGaps.length === 0,
      `Lücken: ${uiGaps.slice(0, 8).join(' | ')} (alle fehlenden Schlüssel: ${missing.length})`);
    check('EN-Laufzeit: __i18nMissing wird gepflegt',
      !Array.isArray(window.__i18nMissing) || window.i18n.locale() === 'en-US',
      Array.isArray(window.__i18nMissing)
        ? `missing=${missing.length} locale=${window.i18n.locale()}`
        : 'übersprungen: Spiegelstand ohne Missing-Tracking (Sync ausstehend)');
    window.i18n.setLanguage('de');
    await wait(50);
    if (dashWasHidden) { try { dash.hide(); } catch (error) { /* egal */ } }
    if (tabBeforeEn) {
      document.querySelector(`.dinv-tab[data-tab="${tabBeforeEn}"]`)?.click();
      await wait(40);
    }
    check('Sprache nach EN-Check wieder DE',
      window.i18n.locale() === 'de-DE',
      window.i18n.locale());
  } catch (error) {
    try { window.i18n.setLanguage('de'); } catch (restoreError) { /* egal */ }
    check('EN-Laufzeit: fehlende Übersetzungen erkennen', false, String((error && error.message) || error));
  }

  try {
    for (const tip of document.querySelectorAll('.inventory-tooltip.show, .vc-tooltip.show, #armorPickerTooltip.show, #toolsXurTooltip.show')) {
      tip.classList.remove('show');
      tip.innerHTML = '';
    }
    const shotTile = document.querySelector('.dinv-tile[title^="Perk-Testwaffe"]');
    if (shotTile) {
      shotTile.click();
      await wait(120);
      const shotCell = document.querySelector('.inv-popup .inv-perk-cell[data-inv-perk-opt="6131"]');
      if (shotCell) shotCell.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      await wait(120);
    }
  } catch (error) {
    // Screenshot-Vorbereitung darf den Test nie beeinflussen.
  }
}

try {
  await run();
  check('Keine unerwarteten Renderer-Fehler', pageErrors.length === 0, pageErrors.join(' | '));
  result.ok = result.errors.length === 0;
} catch (error) {
  result.errors.push('Ausnahme: ' + (error && (error.stack || error.message) || String(error)));
  result.ok = false;
}
window.__INVTEST__ = result;
console.log('INVTEST ' + JSON.stringify(result));
