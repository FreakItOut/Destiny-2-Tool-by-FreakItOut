// ============================================================
// Reine Diff-Helfer für Inventar-Snapshots
// ============================================================
// Vergleich zweier Inventar-Snapshots ohne DOM-/Netzwerkzugriff.
// Wird vom stillen Auto-Abgleich im Inventar und von Tests genutzt.
// Fehlende oder ungültige Listen werden wie leere Listen behandelt.

function itemKeyOf(item) {
  if (!item || typeof item !== 'object') return '';
  return String(item.instanceId || item.hash || '');
}

function addItemList(map, list, location, owner) {
  if (!Array.isArray(list)) return;
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const key = itemKeyOf(item);
    if (!key) continue;
    if (!map.has(key)) {
      map.set(key, { item, location, owner: String(owner || '') });
    }
  }
}

export function collectSnapshotItems(snapshot) {
  const map = new Map();
  if (!snapshot || typeof snapshot !== 'object') return map;
  addItemList(map, snapshot.vault, 'Tresor', '');
  const backpack = snapshot.backpack && typeof snapshot.backpack === 'object' ? snapshot.backpack : {};
  for (const [owner, list] of Object.entries(backpack)) addItemList(map, list, 'Beutetasche', owner);
  const equipped = snapshot.equipped && typeof snapshot.equipped === 'object' ? snapshot.equipped : {};
  for (const [owner, list] of Object.entries(equipped)) addItemList(map, list, 'Angelegt', owner);
  return map;
}

export function postmasterItemIds(snapshot) {
  const ids = new Set();
  const postmaster = snapshot && snapshot.postmaster && typeof snapshot.postmaster === 'object'
    ? snapshot.postmaster
    : {};
  for (const list of Object.values(postmaster)) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const key = itemKeyOf(item);
      if (key) ids.add(key);
    }
  }
  return ids;
}

function perkSignature(item) {
  if (!item || !Array.isArray(item.perks)) return '';
  return item.perks
    .map((perk) => (perk && (perk.n || perk.hash)) || '')
    .join('|');
}

function briefItem(entry) {
  const item = entry && entry.item ? entry.item : {};
  return {
    key: itemKeyOf(item),
    name: item.name || 'Item',
    hash: Number(item.hash) || 0,
    instanceId: String(item.instanceId || ''),
    location: entry ? entry.location : '',
    owner: entry ? entry.owner : '',
    power: Number(item.power) || 0,
    godRoll: Boolean(item.godRoll)
  };
}

function characterItemIds(snapshot, characterId) {
  const ids = new Set();
  if (!snapshot || typeof snapshot !== 'object') return ids;
  const lists = [
    ((snapshot.equipped && typeof snapshot.equipped === 'object' ? snapshot.equipped : {})[characterId] || []),
    ((snapshot.backpack && typeof snapshot.backpack === 'object' ? snapshot.backpack : {})[characterId] || [])
  ];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const key = itemKeyOf(item);
      if (key) ids.add(key);
    }
  }
  return ids;
}

export function diffInventorySnapshots(previous, next) {
  const before = collectSnapshotItems(previous);
  const after = collectSnapshotItems(next);
  const prevPostmaster = postmasterItemIds(previous);
  const nextPostmaster = postmasterItemIds(next);
  let newPostmaster = 0;
  for (const id of nextPostmaster) {
    if (!prevPostmaster.has(id)) newPostmaster += 1;
  }

  const addedItems = [];
  const removedItems = [];
  const movedItems = [];
  const changedItems = [];
  let added = 0;
  let removed = 0;
  let moved = 0;
  let changed = 0;
  let godrollAdded = 0;
  let godrollRemoved = 0;

  for (const [key, entry] of after) {
    const old = before.get(key);
    if (!old) {
      added += 1;
      if (entry.item.godRoll) godrollAdded += 1;
      if (addedItems.length < 12) addedItems.push(briefItem(entry));
      continue;
    }
    if (old.location !== entry.location || old.owner !== entry.owner) {
      moved += 1;
      if (movedItems.length < 12) {
        movedItems.push({
          ...briefItem(entry),
          from: `${old.location}${old.owner ? ` (${old.owner})` : ''}`,
          to: `${entry.location}${entry.owner ? ` (${entry.owner})` : ''}`
        });
      }
    }
    const powerChanged = (Number(old.item.power) || 0) !== (Number(entry.item.power) || 0);
    const perksChanged = perkSignature(old.item) !== perkSignature(entry.item);
    if (powerChanged || perksChanged) {
      changed += 1;
      if (changedItems.length < 12) {
        changedItems.push({
          ...briefItem(entry),
          fromPower: Number(old.item.power) || 0,
          toPower: Number(entry.item.power) || 0,
          perksChanged
        });
      }
    }
  }

  for (const [key, entry] of before) {
    if (after.has(key)) continue;
    removed += 1;
    if (entry.item.godRoll) godrollRemoved += 1;
    if (removedItems.length < 12) removedItems.push(briefItem(entry));
  }

  const characters = [];
  for (const character of (next && Array.isArray(next.characters) ? next.characters : [])) {
    if (!character || !character.id) continue;
    const oldIds = characterItemIds(previous, character.id);
    const newIds = characterItemIds(next, character.id);
    characters.push({
      id: character.id,
      classType: Number(character.classType) || 0,
      added: [...newIds].filter((id) => !oldIds.has(id)).length,
      removed: [...oldIds].filter((id) => !newIds.has(id)).length
    });
  }

  return {
    newPostmaster,
    newItems: added,
    removedCount: removed,
    movedCount: moved,
    changedCount: changed,
    added,
    removed,
    moved,
    changed,
    godrollAdded,
    godrollRemoved,
    addedItems,
    removedItems,
    movedItems,
    changedItems,
    characters
  };
}

export function autoRefreshHasChanges(diff) {
  if (!diff) return false;
  const newPostmaster = Number(diff.newPostmaster) || 0;
  const newItems = Number(diff.newItems != null ? diff.newItems : diff.added) || 0;
  const removed = Number(diff.removedCount != null ? diff.removedCount : diff.removed) || 0;
  const moved = Number(diff.movedCount != null ? diff.movedCount : diff.moved) || 0;
  const changed = Number(diff.changedCount != null ? diff.changedCount : diff.changed) || 0;
  return newPostmaster > 0 || newItems > 0 || removed > 0 || moved > 0 || changed > 0;
}

// Baut die kurze Übersicht für Datenstatus/Verlauf. Die Ausgabe wird
// anschließend (falls Englisch aktiv) über die i18n-Muster übersetzt.
export function autoRefreshSummaryText(diff, at, locale = 'de-DE') {
  const timestamp = Number(at) || Date.now();
  const time = new Date(timestamp).toLocaleTimeString(locale || 'de-DE', { hour: '2-digit', minute: '2-digit' });
  const newPostmaster = Number(diff && diff.newPostmaster) || 0;
  const newItems = Number(diff && (diff.newItems != null ? diff.newItems : diff.added)) || 0;
  const removed = Number(diff && (diff.removedCount != null ? diff.removedCount : diff.removed)) || 0;
  const moved = Number(diff && (diff.movedCount != null ? diff.movedCount : diff.moved)) || 0;
  const changed = Number(diff && (diff.changedCount != null ? diff.changedCount : diff.changed)) || 0;
  const parts = [`Letzter Auto-Abgleich: ${time}`];
  if (newPostmaster > 0) {
    parts.push(`${newPostmaster} ${newPostmaster === 1 ? 'neue Poststelle' : 'neue Poststellen'}`);
  }
  if (newItems > 0) {
    parts.push(newItems === 1 ? '1 neues Item' : `${newItems} neue Items`);
  }
  if (moved > 0) parts.push(`${moved} verschoben`);
  if (removed > 0) parts.push(`${removed} entfernt`);
  if (changed > 0) parts.push(`${changed} geändert`);
  if (parts.length === 1) parts.push('keine Änderungen');
  return parts.join(' · ');
}
