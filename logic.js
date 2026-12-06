// Pure state and spin logic for Project Spinwheel. No DOM access here.
// Section state: { wheel: [{ id, name }], pile: [{ id, name, done, pickedAt }] }.
// Several sections make a workspace, see "Sections" below.

export const STORAGE_KEY = 'spinwheel:v1';
export const MAX_NAME_LENGTH = 60;
// Each section's wheel and pile hold at most this many items each. Older data
// over the limit is kept as it is; only growing a full list is refused.
export const MAX_ITEMS = 32;
export const isFull = (list) => list.length >= MAX_ITEMS;
// At most this many sections. Browser sync holds 512 entries: one per
// section plus up to 64 per full section, and 7 × 65 = 455 fits while
// 8 × 65 = 520 doesn't. Older data with more is kept; adding is refused.
export const MAX_SECTIONS = 7;
export const sectionsFull = (ws) => ws.sections.length >= MAX_SECTIONS;

export function emptyState() {
  return { wheel: [], pile: [] };
}

function newId() {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();
const cleanName = (name) => String(name ?? '').trim().slice(0, MAX_NAME_LENGTH).trim();

export function addProject(state, name) {
  const clean = cleanName(name);
  if (!clean) return { state, error: 'empty' };
  if (state.wheel.some((p) => sameName(p.name, clean))) return { state, error: 'duplicate' };
  if (isFull(state.wheel)) return { state, error: 'full' };
  return {
    state: { ...state, wheel: [...state.wheel, { id: newId(), name: clean }] },
    error: null,
  };
}

export function removeProject(state, id) {
  return { ...state, wheel: state.wheel.filter((p) => p.id !== id) };
}

export function confirmPick(state, id, now) {
  const item = state.wheel.find((p) => p.id === id);
  if (!item || isFull(state.pile)) return state;
  return {
    wheel: state.wheel.filter((p) => p.id !== id),
    pile: [{ id: item.id, name: item.name, done: false, pickedAt: now }, ...state.pile],
  };
}

export function toggleDone(state, id) {
  return {
    ...state,
    pile: state.pile.map((p) => (p.id === id ? { ...p, done: !p.done } : p)),
  };
}

export function returnToWheel(state, id) {
  const item = state.pile.find((p) => p.id === id);
  if (!item || isFull(state.wheel)) return state;
  return {
    wheel: [...state.wheel, { id: item.id, name: item.name }],
    pile: state.pile.filter((p) => p.id !== id),
  };
}

// ---- Deleting tickets (with undo) ----
// Deleting removes tickets for good; the caller keeps the returned `batch`
// for a short while so Undo can put them back exactly. A batch is
// { items: [{ id, name, done, pickedAt, index }], after: [ids left] }.

export function deleteTickets(state, ids) {
  const gone = new Set(ids);
  const items = [];
  state.pile.forEach((p, index) => { if (gone.has(p.id)) items.push({ ...p, index }); });
  if (!items.length) return { state, batch: null };
  const pile = state.pile.filter((p) => !gone.has(p.id));
  return { state: { ...state, pile }, batch: { items, after: pile.map((p) => p.id) } };
}

// Delete every ticket marked done.
export function clearDone(state) {
  return deleteTickets(state, state.pile.filter((p) => p.done).map((p) => p.id));
}

// Put a batch back. If the pile is as the delete left it, every ticket goes
// back to its exact place; if it changed meanwhile (a new pick, another
// window), each goes in by pickedAt, newest first. Tickets whose id is
// already in the section (wheel or pile) are not added twice. The cap is not
// applied: these are the user's own tickets coming back.
export function restoreTickets(state, batch) {
  if (!batch) return { state, restored: 0 };
  const here = new Set([...state.wheel, ...state.pile].map((p) => p.id));
  const items = batch.items.filter((p) => !here.has(p.id));
  if (!items.length) return { state, restored: 0 };
  const strip = ({ id, name, done, pickedAt }) => ({ id, name, done, pickedAt });
  const pile = [...state.pile];
  const unchanged = pile.length === batch.after.length && pile.every((p, i) => p.id === batch.after[i])
    && items.length === batch.items.length;
  if (unchanged) {
    for (const p of [...items].sort((a, b) => a.index - b.index)) pile.splice(p.index, 0, strip(p));
  } else {
    for (const p of items) {
      const at = pile.findIndex((q) => q.pickedAt < p.pickedAt);
      pile.splice(at < 0 ? pile.length : at, 0, strip(p));
    }
  }
  return { state: { ...state, pile }, restored: items.length };
}

// Fix a project's name, on the wheel or on a ticket. Same cleaning as adding;
// a wheel name must stay unique on the wheel (case-insensitive, itself
// excluded, so changing only the case is fine). Tickets keep done/pickedAt.
// Errors: 'empty', 'duplicate', 'missing'. An unchanged name returns the
// same state object, so callers can skip saving.
export function renameItem(state, id, name) {
  const clean = cleanName(name);
  if (!clean) return { state, error: 'empty' };
  const list = state.wheel.some((p) => p.id === id) ? 'wheel'
    : state.pile.some((p) => p.id === id) ? 'pile' : null;
  if (!list) return { state, error: 'missing' };
  if (state[list].find((p) => p.id === id).name === clean) return { state, error: null };
  if (list === 'wheel' && state.wheel.some((p) => p.id !== id && sameName(p.name, clean))) {
    return { state, error: 'duplicate' };
  }
  return {
    state: { ...state, [list]: state[list].map((p) => (p.id === id ? { ...p, name: clean } : p)) },
    error: null,
  };
}

const isObj = (v) => v !== null && typeof v === 'object';
const validName = (v) => typeof v === 'string' && v.trim().length > 0;
const isWheelItem = (p) => isObj(p) && typeof p.id === 'string' && validName(p.name);
// Dates outside ±8.64e15 ms make Intl.DateTimeFormat throw while rendering.
const isTime = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 8.64e15;
const isPileItem = (p) => isWheelItem(p) && typeof p.done === 'boolean' && isTime(p.pickedAt);

// Keep only well-formed items and known fields. Returns null for non-objects.
function pickState(data) {
  if (!isObj(data) || Array.isArray(data)) return null;
  const wheel = Array.isArray(data.wheel) ? data.wheel.filter(isWheelItem) : [];
  const pile = Array.isArray(data.pile) ? data.pile.filter(isPileItem) : [];
  return {
    wheel: wheel.map(({ id, name }) => ({ id, name })),
    pile: pile.map(({ id, name, done, pickedAt }) => ({ id, name, done, pickedAt })),
  };
}

export function loadState(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw == null) return emptyState();
    return pickState(JSON.parse(raw)) ?? emptyState();
  } catch {
    return emptyState();
  }
}

export function saveState(storage, state) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

// ---- Import and export ----
// A backup is the saved state plus a small header, as pretty-printed JSON.
// A name list is plain text, one project per line; for CSV the first column.

export const BACKUP_APP = 'project-spinwheel';
export const BACKUP_VERSION = 1;

const stripBom = (text) => String(text ?? '').replace(/^﻿/, '');
const pad2 = (n) => String(n).padStart(2, '0');

export function exportState(state, now) {
  return JSON.stringify({
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date(now).toISOString(),
    wheel: state.wheel.map(({ id, name }) => ({ id, name })),
    pile: state.pile.map(({ id, name, done, pickedAt }) => ({ id, name, done, pickedAt })),
  }, null, 2) + '\n';
}

// Local date, so an evening export isn't named after tomorrow.
export function exportFileName(date) {
  return `spinwheel-${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}.json`;
}

// Parse a backup file (or a raw localStorage value). Returns a clean state,
// or null when the text isn't JSON with a wheel or pile list.
export function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(stripBom(text));
  } catch {
    return null;
  }
  if (!isObj(data) || (!Array.isArray(data.wheel) && !Array.isArray(data.pile))) return null;
  return tidyState(pickState(data), new Set());
}

// Trim names, drop repeated ids (tracked in `ids`) and repeated wheel names.
function tidyState(picked, ids) {
  const firstId = (p) => !ids.has(p.id) && ids.add(p.id);
  const tidy = (list) =>
    list.map((p) => ({ ...p, name: cleanName(p.name) })).filter((p) => p.name && firstId(p));
  const wheel = [];
  for (const p of tidy(picked.wheel)) {
    if (!wheel.some((q) => sameName(q.name, p.name))) wheel.push(p);
  }
  return { wheel, pile: tidy(picked.pile) };
}

// Add a backup to the current state. Items whose id is already here are
// skipped, as are wheel names already on the wheel. The pile stays newest first.
// With `fit`, new items are added only until each list holds MAX_ITEMS; the
// names left out are returned in `skipped` ({ wheel: [...], pile: [...] }).
// Duplicates never count towards the cap. `over` lists what a merge without
// `fit` pushes over the cap.
export function mergeBackup(state, incoming, { fit = false } = {}) {
  const ids = new Set([...state.wheel, ...state.pile].map((p) => p.id));
  const skipped = { wheel: [], pile: [] };
  const wheel = [...state.wheel];
  for (const p of incoming.wheel) {
    if (ids.has(p.id) || wheel.some((q) => sameName(q.name, p.name))) continue;
    ids.add(p.id);
    if (fit && isFull(wheel)) { skipped.wheel.push(p.name); continue; }
    wheel.push(p);
  }
  const newPile = [];
  for (const p of incoming.pile) {
    if (ids.has(p.id)) continue;
    ids.add(p.id);
    if (fit && state.pile.length + newPile.length >= MAX_ITEMS) { skipped.pile.push(p.name); continue; }
    newPile.push(p);
  }
  const pile = [...state.pile, ...newPile].sort((a, b) => b.pickedAt - a.pickedAt);
  const added = wheel.length - state.wheel.length + newPile.length;
  const next = { wheel, pile };
  return { state: next, added, over: listsOverCap(state, next), skipped };
}

// A whole section's lists cut to MAX_ITEMS each (for "Import what fits"
// when a section comes in new or replaces one).
function fitLists(data) {
  return {
    state: { wheel: data.wheel.slice(0, MAX_ITEMS), pile: data.pile.slice(0, MAX_ITEMS) },
    skipped: {
      wheel: data.wheel.slice(MAX_ITEMS).map((p) => p.name),
      pile: data.pile.slice(MAX_ITEMS).map((p) => p.name),
    },
  };
}

// Header cells skipped at the top of a CSV (English and German).
const NAME_HEADERS = new Set(['name', 'names', 'project', 'projects', 'projekt', 'projekte']);

// First field of a CSV line. Handles quotes ("a, b" and "say ""hi""") and
// comma, semicolon (Excel in many locales) or tab as the delimiter.
function firstCsvField(line) {
  const s = line.trimStart();
  if (!s.startsWith('"')) return s.split(/[,;\t]/)[0];
  let out = '';
  for (let i = 1; i < s.length; i++) {
    if (s[i] !== '"') out += s[i];
    else if (s[i + 1] === '"') { out += '"'; i++; }
    else break;
  }
  return out;
}

export function parseNameList(text, { csv = false } = {}) {
  const names = stripBom(text)
    .split(/\r\n|\n|\r/)
    .map((line) => (csv ? firstCsvField(line) : line).trim())
    .filter(Boolean);
  if (csv && names.length && NAME_HEADERS.has(names[0].toLowerCase())) names.shift();
  return names;
}

// Add names to the wheel with the same rules as typing them in. `full`
// counts new names that didn't fit (the wheel hit MAX_ITEMS), and
// `fullNames` lists them, so callers can refuse the list or report exactly
// what was left out. Duplicates are `skipped` and never count as full.
export function addNames(state, names) {
  let next = state;
  let added = 0;
  const fullNames = [];
  for (const name of names) {
    const r = addProject(next, name);
    if (!r.error) { next = r.state; added++; }
    else if (r.error === 'full') fullNames.push(cleanName(name));
  }
  return { state: next, added, skipped: names.length - added - fullNames.length, full: fullNames.length, fullNames };
}

// Lists ('wheel', 'pile') that a change pushes over MAX_ITEMS. A list that
// was already over the limit and didn't grow is fine (older data is kept).
export function listsOverCap(before, after) {
  return ['wheel', 'pile'].filter((list) => after[list].length > MAX_ITEMS
    && after[list].length > (before?.[list]?.length ?? 0));
}

// ---- Sections ----
// A workspace holds several sections, each with its own wheel and pile:
// { sections: [{ id, name, wheel, pile }], activeId }. The functions above
// work on one section's { wheel, pile }; these manage the list around them.
// Older saves (a single wheel and pile) become the first section.

export const WORKSPACE_KEY = 'spinwheel:v2';
export const DEFAULT_SECTION_NAME = 'My projects';
export const WORKSPACE_VERSION = 2;

const sectionData = ({ wheel, pile }) => ({ wheel, pile });

export function newSection(name, data = emptyState()) {
  return { id: newId(), name, ...sectionData(data) };
}

export function emptyWorkspace() {
  const first = newSection(DEFAULT_SECTION_NAME);
  return { sections: [first], activeId: first.id };
}

export function activeSection(ws) {
  return ws.sections.find((s) => s.id === ws.activeId) ?? ws.sections[0];
}

export function selectSection(ws, id) {
  return ws.sections.some((s) => s.id === id) ? { ...ws, activeId: id } : ws;
}

// Replace one section's wheel and pile.
export function updateSection(ws, id, data) {
  return {
    ...ws,
    sections: ws.sections.map((s) => (s.id === id ? { ...s, ...sectionData(data) } : s)),
  };
}

function checkSectionName(ws, name, exceptId = null) {
  const clean = cleanName(name);
  if (!clean) return { clean, error: 'empty' };
  if (ws.sections.some((s) => s.id !== exceptId && sameName(s.name, clean))) {
    return { clean, error: 'duplicate' };
  }
  return { clean, error: null };
}

// Add a section and switch to it. Error 'full' at MAX_SECTIONS.
export function addSection(ws, name) {
  if (sectionsFull(ws)) return { ws, error: 'full' };
  const { clean, error } = checkSectionName(ws, name);
  if (error) return { ws, error };
  const section = newSection(clean);
  return { ws: { sections: [...ws.sections, section], activeId: section.id }, error: null };
}

export function renameSection(ws, id, name) {
  const { clean, error } = checkSectionName(ws, name, id);
  if (error) return { ws, error };
  return {
    ws: { ...ws, sections: ws.sections.map((s) => (s.id === id ? { ...s, name: clean } : s)) },
    error: null,
  };
}

// Remove a section. The last one stays. If it was active, its neighbour
// (the next one, or the previous one at the end) becomes active.
export function removeSection(ws, id) {
  const index = ws.sections.findIndex((s) => s.id === id);
  if (index < 0 || ws.sections.length < 2) return ws;
  const sections = ws.sections.filter((s) => s.id !== id);
  const activeId = ws.activeId === id
    ? sections[Math.min(index, sections.length - 1)].id
    : ws.activeId;
  return { sections, activeId };
}

export const isEmptySection = (s) => s.wheel.length === 0 && s.pile.length === 0;

// Nothing worth keeping: one section, nothing in it.
export const isBlankWorkspace = (ws) => ws.sections.length === 1 && isEmptySection(ws.sections[0]);

// "Name", then "Name 2", "Name 3"… until it's free.
function uniqueName(name, taken) {
  const free = (n) => !taken.some((t) => sameName(t, n));
  if (free(name)) return name;
  for (let k = 2; ; k++) {
    const suffix = ` ${k}`;
    const candidate = name.slice(0, MAX_NAME_LENGTH - suffix.length).trimEnd() + suffix;
    if (free(candidate)) return candidate;
  }
}

// Keep only well-formed sections. Names are cleaned and made unique, section
// ids are kept unique, item ids are unique within each section (the same item
// id may appear in several sections, e.g. after importing one backup twice;
// every item operation works inside one section), and a
// missing or unknown activeId falls back to the first section. Returns null
// when there's no usable section.
function pickWorkspace(data) {
  if (!isObj(data) || !Array.isArray(data.sections)) return null;
  const sectionIds = new Set();
  const sections = [];
  for (const raw of data.sections) {
    if (!isObj(raw) || typeof raw.id !== 'string' || sectionIds.has(raw.id)) continue;
    const name = cleanName(raw.name);
    if (!name) continue;
    sectionIds.add(raw.id);
    const picked = pickState(raw);
    sections.push({
      id: raw.id,
      name: uniqueName(name, sections.map((s) => s.name)),
      ...tidyState(picked, new Set()),
    });
  }
  if (!sections.length) return null;
  const activeId = sectionIds.has(data.activeId) ? data.activeId : sections[0].id;
  return { sections, activeId };
}

// Load the saved workspace, or turn an older single-wheel save into one.
export function loadWorkspace(storage) {
  try {
    const raw = storage.getItem(WORKSPACE_KEY);
    if (raw != null) {
      const ws = pickWorkspace(JSON.parse(raw));
      if (ws) return ws;
    }
  } catch { /* fall through */ }
  const old = loadState(storage);
  const ws = emptyWorkspace();
  return isEmptySection(old) ? ws : updateSection(ws, ws.activeId, old);
}

// In the extension, `syncBase` (what browser sync held when this copy was
// last in step with it) is saved alongside; see loadSyncBase.
export function saveWorkspace(storage, ws, syncBase = null) {
  try {
    storage.setItem(WORKSPACE_KEY, JSON.stringify(syncBase ? { ...ws, syncBase } : ws));
    return true;
  } catch {
    return false;
  }
}

export function exportWorkspace(ws, now) {
  return JSON.stringify({
    app: BACKUP_APP,
    version: WORKSPACE_VERSION,
    exportedAt: new Date(now).toISOString(),
    activeId: ws.activeId,
    sections: ws.sections.map(({ id, name, wheel, pile }) => ({
      id,
      name,
      wheel: wheel.map(({ id, name }) => ({ id, name })),
      pile: pile.map(({ id, name, done, pickedAt }) => ({ id, name, done, pickedAt })),
    })),
  }, null, 2) + '\n';
}

// Parse any backup. Returns
//   { kind: 'sections', ws }  for a backup with sections,
//   { kind: 'single', state } for an older one with a single wheel and pile,
//   or null when it isn't a backup.
export function parseAnyBackup(text) {
  let data;
  try {
    data = JSON.parse(stripBom(text));
  } catch {
    return null;
  }
  if (isObj(data) && Array.isArray(data.sections)) {
    const ws = pickWorkspace(data);
    return ws ? { kind: 'sections', ws } : null;
  }
  const state = parseBackup(text);
  return state ? { kind: 'single', state } : null;
}

// ---- Importing a backup with sections ----
// A plan says where each incoming section goes:
//   { id: incomingId, action: 'merge' | 'replace' | 'new' | 'skip', target: existingId }
// 'merge' adds what's new to an existing section (mergeBackup), 'replace'
// swaps an existing section's projects and tickets for the incoming ones
// (it keeps its name and id), 'new' adds it as a section, 'skip' leaves it out.

// Merge into the section with the same id, else the same name; else new.
export function defaultImportPlan(ws, incoming) {
  return incoming.sections.map((inc) => {
    const match = ws.sections.find((s) => s.id === inc.id)
      ?? ws.sections.find((s) => sameName(s.name, inc.name));
    return match ? { id: inc.id, action: 'merge', target: match.id } : { id: inc.id, action: 'new', target: null };
  });
}

// Does a plan work? `count` is the number of sections afterwards. It fits
// when it stays within MAX_SECTIONS, or adds no section (older data with
// more sections is kept, but can't grow). Errors: 'sections' (too many),
// 'replace-twice' (two sections replace the same one), 'target' (unknown).
export function checkImportPlan(ws, plan) {
  const added = plan.filter((p) => p.action === 'new').length;
  const count = ws.sections.length + added;
  const replaced = plan.filter((p) => p.action === 'replace').map((p) => p.target);
  let error = null;
  if (plan.some((p) => (p.action === 'merge' || p.action === 'replace')
    && !ws.sections.some((s) => s.id === p.target))) error = 'target';
  else if (new Set(replaced).size !== replaced.length) error = 'replace-twice';
  else if (added && count > MAX_SECTIONS) error = 'sections';
  return { count, added, error };
}

// Carry out a plan. Replacements happen first, then merges and new sections
// in plan order. With `fit`, lists are filled up to MAX_ITEMS and the rest
// is reported in `skipped` ([{ name, list, names }]); without it, `over`
// lists every { id, name, list, count } the import would push over the cap.
// The active section stays the same.
export function applyImportPlan(ws, incoming, plan, { fit = false } = {}) {
  const sections = ws.sections.map((s) => ({ ...s }));
  const byId = new Map(incoming.sections.map((s) => [s.id, s]));
  const skippedBy = new Map(); // section id → { wheel, pile }
  const note = (id, sk) => {
    if (!sk) return;
    const cur = skippedBy.get(id) ?? { wheel: [], pile: [] };
    skippedBy.set(id, { wheel: [...cur.wheel, ...sk.wheel], pile: [...cur.pile, ...sk.pile] });
  };
  let added = 0;
  let addedSections = 0;
  const steps = [...plan.filter((p) => p.action === 'replace'), ...plan.filter((p) => p.action !== 'replace')];
  for (const step of steps) {
    const inc = byId.get(step.id);
    if (!inc || step.action === 'skip') continue;
    const data = { wheel: inc.wheel, pile: inc.pile };
    if (step.action === 'merge' || step.action === 'replace') {
      const i = sections.findIndex((s) => s.id === step.target);
      if (i < 0) continue;
      if (step.action === 'merge') {
        const r = mergeBackup(sections[i], data, { fit });
        sections[i] = { ...sections[i], ...r.state };
        added += r.added;
        if (fit) note(sections[i].id, r.skipped);
      } else {
        const r = fit ? fitLists(data) : { state: data };
        sections[i] = { ...sections[i], ...r.state };
        added += r.state.wheel.length + r.state.pile.length;
        note(sections[i].id, r.skipped);
      }
    } else if (step.action === 'new') {
      const r = fit ? fitLists(data) : { state: data };
      const id = sections.some((s) => s.id === inc.id) ? newId() : inc.id;
      sections.push({ id, name: uniqueName(inc.name, sections.map((s) => s.name)), ...r.state });
      added += r.state.wheel.length + r.state.pile.length;
      addedSections++;
      note(id, r.skipped);
    }
  }
  const over = [];
  for (const s of sections) {
    const before = ws.sections.find((b) => b.id === s.id);
    for (const list of listsOverCap(before, s)) {
      over.push({ id: s.id, name: s.name, list, count: s[list].length });
    }
  }
  const skipped = [];
  for (const s of sections) {
    const sk = skippedBy.get(s.id);
    for (const list of ['wheel', 'pile']) {
      if (sk?.[list].length) skipped.push({ name: s.name, list, names: sk[list] });
    }
  }
  return { ws: { ...ws, sections }, added, addedSections, over, skipped };
}

// Merge a backup with sections using the default plan: an incoming section
// joins the section with the same id, or else the same name; the rest come
// in as new sections. See applyImportPlan for `over` and `fit`.
export function mergeWorkspace(ws, incoming, options) {
  return applyImportPlan(ws, incoming, defaultImportPlan(ws, incoming), options);
}

// ---- Browser sync (extension only) ----
// In the extension the workspace is also kept in chrome.storage.sync, which
// allows ~100 KB in total, 8 KB per entry and 512 entries. Each section and
// each project is its own small entry, so edits on two computers to
// different projects merge, and the same project is last-write-wins:
//   's:' + sectionId           → { n: name, o: order }
//   'i:' + sectionId + ':' + id → wheel { n, o } or ticket { n, d: 0|1, t: pickedAt }
// Ids are URI-encoded in keys, so an imported id with ':' can't collide.
// Picking or ticking a project rewrites only its own entry. Which section is
// on screen and the Spin/Swipe mode are per computer and not synced.

export const SYNC_QUOTA_BYTES = 102400;
export const SYNC_ITEM_BYTES = 8192;
export const SYNC_MAX_KEYS = 512;
export const RESTORED_SECTION_NAME = 'Restored section';

const SEC = 's:';
const ITEM = 'i:';
const enc = encodeURIComponent;
const sectionKey = (sid) => SEC + enc(sid);
const itemKey = (sid, id) => `${ITEM}${enc(sid)}:${enc(id)}`;

export const isSyncKey = (key) => typeof key === 'string' && (key.startsWith(SEC) || key.startsWith(ITEM));

// Only our entries from everything chrome.storage.sync returned.
export function syncItemsOnly(all) {
  const items = {};
  if (!isObj(all)) return items;
  for (const [key, value] of Object.entries(all)) {
    if (isSyncKey(key) && isObj(value)) items[key] = value;
  }
  return items;
}

// Workspace → entries. `prev` (what sync holds) keeps existing order numbers
// where they still fit, so appending or removing one project doesn't rewrite
// the others.
export function toSyncItems(ws, prev = {}) {
  const items = {};
  const ordered = (keys) => {
    let last = -1;
    return keys.map((k) => {
      const po = prev[k]?.o;
      const o = Number.isInteger(po) && po > last && !('t' in prev[k]) ? po : last + 1;
      last = o;
      return o;
    });
  };
  const secKeys = ws.sections.map((s) => sectionKey(s.id));
  ordered(secKeys).forEach((o, i) => { items[secKeys[i]] = { n: ws.sections[i].name, o }; });
  for (const s of ws.sections) {
    const wheelKeys = s.wheel.map((p) => itemKey(s.id, p.id));
    ordered(wheelKeys).forEach((o, i) => { items[wheelKeys[i]] = { n: s.wheel[i].name, o }; });
    for (const p of s.pile) items[itemKey(s.id, p.id)] = { n: p.name, d: p.done ? 1 : 0, t: p.pickedAt };
  }
  return items;
}

const byOrder = (a, b) => a.o - b.o || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// Entries → workspace, cleaned like a saved workspace. Projects whose section
// entry is gone (deleted on one computer while edited on another) come back
// in a "Restored section" instead of vanishing. Null when there's nothing.
export function fromSyncItems(all, activeId = null) {
  const metas = new Map();
  const groups = new Map();
  const group = (sid) => {
    if (!groups.has(sid)) groups.set(sid, { wheel: [], pile: [] });
    return groups.get(sid);
  };
  for (const [key, v] of Object.entries(syncItemsOnly(all))) {
    try {
      if (key.startsWith(SEC)) {
        metas.set(decodeURIComponent(key.slice(SEC.length)), v);
        continue;
      }
      const parts = key.slice(ITEM.length).split(':');
      if (parts.length !== 2) continue;
      const [sid, id] = parts.map(decodeURIComponent);
      if ('t' in v) group(sid).pile.push({ id, name: v.n, done: v.d === 1 || v.d === true, pickedAt: v.t });
      else group(sid).wheel.push({ id, name: v.n, o: Number.isFinite(v.o) ? v.o : Infinity });
    } catch { /* a key that doesn't decode isn't ours */ }
  }
  const ids = new Set([...metas.keys(), ...groups.keys()]);
  const sections = [...ids].map((id) => {
    const meta = metas.get(id);
    const g = groups.get(id) ?? { wheel: [], pile: [] };
    return {
      id,
      o: meta && Number.isFinite(meta.o) ? meta.o : Infinity,
      name: (meta && cleanName(meta.n)) || RESTORED_SECTION_NAME,
      wheel: g.wheel.sort(byOrder).map(({ id: pid, name }) => ({ id: pid, name })),
      pile: g.pile.sort((a, b) => b.pickedAt - a.pickedAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    };
  }).sort(byOrder);
  return pickWorkspace({ sections, activeId });
}

// Compare entry fields, not JSON text: chrome.storage doesn't keep key order,
// so a ticket written as { n, d, t } may read back as { d, n, t }.
const SYNC_FIELDS = ['n', 'o', 'd', 't'];
const sameEntry = (a, b) => (a === undefined || b === undefined
  ? a === b
  : isObj(a) && isObj(b) && SYNC_FIELDS.every((f) => (f in a) === (f in b) && a[f] === b[f]));

// What to write to get from one set of entries to the next.
export function syncChanges(prev, next) {
  const set = {};
  for (const [key, value] of Object.entries(next)) {
    if (!sameEntry(prev[key], value)) set[key] = value;
  }
  const remove = Object.keys(prev).filter((key) => !(key in next));
  return { set, remove };
}

export const sameSyncItems = (a, b) => {
  const { set, remove } = syncChanges(a, b);
  return !Object.keys(set).length && !remove.length;
};

// Three-way merge of entries. `base` is what sync held when this computer
// last caught up, `desired` what this computer wants now, `remote` what
// sync holds now. An entry this computer changed (or deleted) since `base`
// keeps the local version; everything else follows `remote`.
export function rebaseSync(desired, base, remote) {
  const out = {};
  for (const key of new Set([...Object.keys(desired), ...Object.keys(base), ...Object.keys(remote)])) {
    const v = sameEntry(desired[key], base[key]) ? remote[key] : desired[key];
    if (v !== undefined) out[key] = v;
  }
  return out;
}

// First start with sync, or later starts. With a saved `base` the local copy
// and sync are merged entry by entry (local changes that never got synced
// survive). Without one (first time on this computer), the local workspace
// is merged in like Import → Merge, unless it's blank. Over-limit lists are
// kept: nothing is dropped.
export function joinSync(local, remote, base) {
  if (isObj(base)) {
    return fromSyncItems(rebaseSync(toSyncItems(local, base), base, remote), local.activeId) ?? local;
  }
  const remoteWs = fromSyncItems(remote, local.activeId);
  if (!remoteWs) return local;
  if (isBlankWorkspace(local)) return remoteWs;
  return mergeWorkspace(remoteWs, local).ws;
}

const utf8 = (text) => new TextEncoder().encode(text).length;
// Chrome measures key + JSON value in UTF-8. Count characters it may escape
// (<, >, &, U+2028/9) as 6 bytes, so the estimate is never too low.
const jsonBytes = (value) => utf8(JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, '\\u0000'));

// How much of the sync quota a set of entries uses.
export function syncUsage(items) {
  let bytes = 0;
  let biggest = 0;
  const keys = Object.keys(items);
  for (const key of keys) {
    const size = utf8(key) + jsonBytes(items[key]);
    bytes += size;
    biggest = Math.max(biggest, size);
  }
  return { bytes, keys: keys.length, biggest };
}

// Why these entries can't be synced: 'keys', 'bytes', 'item', or null.
export function syncProblem(items) {
  const u = syncUsage(items);
  if (u.keys > SYNC_MAX_KEYS) return 'keys';
  if (u.bytes > SYNC_QUOTA_BYTES) return 'bytes';
  if (u.biggest > SYNC_ITEM_BYTES) return 'item';
  return null;
}

// The sync base is saved inside the workspace value (`syncBase`), in the
// same write, so the local copy and the base it was made from always
// match, whichever window saved last. Null when there is none.
// The writes that take sync from `prev` to `next`, in order:
// [{ kind: 'set', items }, { kind: 'remove', keys }]. Normally new entries go
// first, so a write that fails halfway never leaves projects missing. But
// Chrome checks its quotas on each call, and during that order old and new
// entries exist together: a Replace with different ids can pass 512
// entries or 100 KB although the end state fits, and would then be refused
// on every retry. In that case remove first, then set (PR #9 review).
export function syncWriteSteps(prev, next) {
  const { set, remove } = syncChanges(prev, next);
  const setStep = Object.keys(set).length ? [{ kind: 'set', items: set }] : [];
  const removeStep = remove.length ? [{ kind: 'remove', keys: remove }] : [];
  const setFirstFits = !syncProblem({ ...prev, ...set });
  return setFirstFits ? [...setStep, ...removeStep] : [...removeStep, ...setStep];
}

export function loadSyncBase(storage) {
  try {
    const data = JSON.parse(storage.getItem(WORKSPACE_KEY));
    return isObj(data?.syncBase) && !Array.isArray(data.syncBase) ? syncItemsOnly(data.syncBase) : null;
  } catch {
    return null;
  }
}

// ---- Swipe deck ----
// Swipe mode deals the wheel's projects one at a time in random order. A deck
// is the list of ids still to come this round; when it runs out, the whole
// wheel is shuffled into a new round.

export function shuffle(list, rand) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Draw the next card. Ids no longer on the wheel are dropped. `lastId` (the
// card just shown) is never dealt straight back unless it's the only one left.
// Projects added mid-round join at the next reshuffle.
export function drawCard(deck, wheel, rand, lastId = null) {
  const onWheel = new Set(wheel.map((p) => p.id));
  let rest = deck.filter((id) => onWheel.has(id) && id !== lastId);
  if (!rest.length) {
    rest = shuffle([...onWheel], rand);
    if (rest.length > 1 && rest[0] === lastId) [rest[0], rest[1]] = [rest[1], rest[0]];
  }
  return { id: rest[0] ?? null, deck: rest.slice(1) };
}

// ---- Spin geometry ----
// Slice i spans [i*w, (i+1)*w) radians clockwise from the pointer (top) when
// the wheel's rotation is 0, with w = 2π/n. Rotating the wheel clockwise by r
// puts wheel-angle (-r mod 2π) under the pointer.

const TAU = Math.PI * 2;
const mod = (a, m) => ((a % m) + m) % m;

export function pickIndex(n, rand) {
  return Math.min(n - 1, Math.floor(rand() * n));
}

export function indexAtPointer(rotation, n) {
  const w = TAU / n;
  return Math.min(n - 1, Math.floor(mod(-rotation, TAU) / w));
}

export function targetRotation(current, index, n, rand) {
  const w = TAU / n;
  const turns = Math.min(8, 5 + Math.floor(rand() * 4));
  const offset = 0.15 + 0.7 * rand();
  const angle = (index + offset) * w;
  const delta = mod(-angle - current, TAU);
  return current + delta + turns * TAU;
}

// Palette indices for n slices; neighbours (including last → first) differ.
export function sliceColors(n, paletteSize) {
  const colors = Array.from({ length: n }, (_, i) => i % paletteSize);
  if (n > 1 && colors[n - 1] === colors[0]) {
    let c = colors[n - 1];
    do c = (c + 1) % paletteSize;
    while (c === colors[0] || c === colors[n - 2]);
    colors[n - 1] = c;
  }
  return colors;
}

export function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}
