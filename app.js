import {
  addProject, removeProject, confirmPick, toggleDone, returnToWheel, renameItem, MAX_NAME_LENGTH,
  deleteTickets, clearDone, restoreTickets,
  MAX_ITEMS, isFull, MAX_SECTIONS, sectionsFull,
  defaultImportPlan, checkImportPlan, applyImportPlan,
  WORKSPACE_KEY, loadWorkspace, saveWorkspace, activeSection, selectSection, updateSection,
  addSection, renameSection, removeSection, isEmptySection, isBlankWorkspace,
  exportWorkspace, exportFileName, parseAnyBackup, mergeBackup,
  parseNameList, addNames,
  syncItemsOnly, toSyncItems, syncWriteSteps, sameSyncItems, joinSync,
  syncUsage, syncProblem, loadSyncBase, SYNC_QUOTA_BYTES, SYNC_MAX_KEYS,
  drawCard,
  pickIndex, targetRotation, indexAtPointer, sliceColors, easeOutCubic,
} from './logic.js';

// Colour themes: themes.js (loaded in <head>) holds the registry and has
// already put the saved theme on the page. `theme` is the one showing; the
// canvas takes its colours from it.
const Themes = globalThis.SpinwheelThemes;
let theme = Themes.current;
const FONT = '"Bricolage Grotesque", system-ui, sans-serif';
const TAU = Math.PI * 2;
const SPIN_MS = 4500;
const SPIN_MS_REDUCED = 600;
const MAX_IMPORT_BYTES = 1024 * 1024;
const MODE_KEY = 'spinwheel:mode';
const FLY_MS = 260;

const $ = (id) => document.getElementById(id);
const el = {
  pickNote: $('pick-note'), syncWarn: $('sync-warn'),
  wheel: $('wheel'), canvas: $('wheel-canvas'), pointer: $('pointer'), spin: $('spin'),
  empty: $('wheel-empty'), side: $('side'),
  form: $('add-form'), input: $('add-input'), addError: $('add-error'),
  wheelList: $('wheel-list'), wheelCount: $('wheel-count'),
  pileList: $('pile-list'), pileCount: $('pile-count'), pileEmpty: $('pile-empty'),
  clearDone: $('clear-done'), clearHint: $('clear-hint'),
  undo: $('undo'), undoText: $('undo-text'), undoBtn: $('undo-btn'),
  saveNote: $('save-note'), announce: $('announce'),
  dialog: $('result'), resultName: $('result-name'), keep: $('result-keep'), again: $('result-again'),
  exportBtn: $('export'), importBtn: $('import'), importFile: $('import-file'),
  modeSpin: $('mode-spin'), modeSwipe: $('mode-swipe'),
  deck: $('deck'), card: $('card'), cardName: $('card-name'), deckEmpty: $('deck-empty'),
  deckActions: $('deck-actions'), deckYes: $('deck-yes'), deckNo: $('deck-no'),
  backupStatus: $('backup-status'), importDialog: $('import-dialog'), importTitle: $('import-title'),
  importText: $('import-text'),
  sectionsNav: $('sections'), sectionList: $('section-list'), sectionNew: $('section-new'),
  sectionTitle: $('section-title'), sectionRename: $('section-rename'), sectionDelete: $('section-delete'),
  sectionDialog: $('section-dialog'), sectionForm: $('section-form'), sectionLead: $('section-dialog-lead'),
  sectionName: $('section-name'), sectionError: $('section-error'), sectionSave: $('section-save'),
  deleteDialog: $('delete-dialog'), deleteTitle: $('delete-title'), deleteText: $('delete-text'),
  sectionLimit: $('section-limit'),
  planDialog: $('plan-dialog'), planLead: $('plan-lead'), planCount: $('plan-count'),
  planList: $('plan-list'), planImport: $('plan-import'),
  fitDialog: $('fit-dialog'), fitText: $('fit-text'),
  skippedDialog: $('skipped-dialog'), skippedTitle: $('skipped-title'), skippedText: $('skipped-text'),
  skippedCopy: $('skipped-copy'), copyStatus: $('copy-status'),
  theme: $('theme'), themeButton: $('theme-button'), themeName: $('theme-name'), themeMenu: $('theme-menu'),
  themeBuiltIn: $('theme-builtin'), themeCustom: $('theme-custom'),
  themeImport: $('theme-import'), themeExport: $('theme-export'), themeFile: $('theme-file'),
  themeStatus: $('theme-status'),
  themeUndo: $('theme-undo'), themeUndoText: $('theme-undo-text'), themeUndoBtn: $('theme-undo-btn'),
  themeDialog: $('theme-dialog'), themeDialogTitle: $('theme-dialog-title'), themeDialogText: $('theme-dialog-text'),
  themeDialogList: $('theme-dialog-list'), themeDialogActions: $('theme-dialog-actions'),
};

const storage = (() => { try { return window.localStorage; } catch { return null; } })();
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const dateFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });

// In the extension the workspace also lives in chrome.storage.sync, so it
// follows you to your other computers (see "Browser sync" below). The full
// copy in localStorage is always kept. The website has no sync.
let syncArea = (() => { try { return globalThis.chrome?.storage?.sync ?? null; } catch { return null; } })();
let synced = {};          // what browser sync held when this window last caught up
let joined = false;       // false until there's something to sync (see joinWith)
let syncChain = Promise.resolve();
let syncWrites = 0;       // bumps when a write starts, so reads that overlap one get redone
let syncPending = 0;      // writes queued or in flight
let refreshDue = false;   // a refresh was held back by a write; run it when writes settle
let remoteWaiting = false; // a change from elsewhere arrived mid-spin or mid-swipe
let retryTimer = null;
let backoff = false;      // after a refused write, retry on a timer instead of at once
let localSaved = true;

// The workspace holds every section; `state` is the active one's { wheel, pile }.
let ws = loadWorkspace(storage);
let state = activeSection(ws);
let rotation = 0;
let spinning = false;
let arrivingId = null;
let pendingImport = null;
let mode = (() => { try { return storage?.getItem(MODE_KEY) === 'swipe' ? 'swipe' : 'spin'; } catch { return 'spin'; } })();
let deck = [];
let cardId = null;
let flying = false;
// The name being edited in a list: { id, value, error }, or null.
let editing = null;
let rendering = false;
let pointerDown = false;
let renderPending = false;

function rand() {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] / 4294967296;
}

// ---------- State changes ----------

// Change the active section.
function commit(next, message) {
  commitWs(updateSection(ws, ws.activeId, next), message);
}

// Change the workspace (sections, which one is active, or their contents).
function commitWs(next, message) {
  store(next);
  render();
  if (message) el.announce.textContent = message;
}

// Save a new workspace without redrawing (commitWs does both).
function store(next) {
  ws = next;
  state = activeSection(ws);
  saveLocal();
  if (syncArea) queueSync();
  else setSaveNote(localSaved ? NOTE_LOCAL : NOTE_NOT_SAVED, !localSaved);
}

// The local copy, plus (in the extension, once joined) the sync base it
// matches, in one write.
function saveLocal() {
  localSaved = saveWorkspace(storage, ws, syncArea && joined ? synced : null);
}

const NOTE_LOCAL = 'Saved in this browser.';
const NOTE_NOT_SAVED = 'Not saved: this browser blocks saving, so changes last only until you close the tab.';
const NOTE_SYNCED = 'Saved on this computer and in browser sync.';
const NOTE_NO_SYNC = 'Saved on this computer only: browser sync isn’t available here.';

function setSaveNote(text, warn) {
  el.saveNote.textContent = text;
  el.saveNote.classList.toggle('warn', warn);
  // Problems also show at the top, where the side panel always shows them.
  el.syncWarn.textContent = warn ? text : '';
  el.syncWarn.hidden = !warn;
}

// ---------- Browser sync (extension only) ----------

const kb = (bytes) => Math.ceil(bytes / 1024);

function syncFailText(problem, items) {
  const kept = 'Everything is still saved on this computer.';
  if (!localSaved) return NOTE_NOT_SAVED;
  if (problem === 'keys') {
    return `Not synced: too many projects for browser sync (${syncUsage(items).keys} entries, ${SYNC_MAX_KEYS} at most). ${kept} Remove old tickets or a section to sync again.`;
  }
  if (problem === 'bytes') {
    return `Not synced: browser sync is full (${kb(syncUsage(items).bytes)} KB of ${kb(SYNC_QUOTA_BYTES)} KB). ${kept} Remove old tickets or a section, or shorten long names, to sync again.`;
  }
  if (problem === 'item') return `Not synced: one entry is too big for browser sync. ${kept}`;
  return `Not synced: browser sync refused the change (too many changes a minute, or it’s full). ${kept} Trying again in a minute.`;
}

function syncOk() {
  setSaveNote(localSaved ? NOTE_SYNCED : NOTE_NOT_SAVED, !localSaved);
}

// Merge the local copy with what browser sync holds. With a saved base
// (this computer synced before) it's entry by entry, so local changes that
// never reached sync survive; the first time, local data is merged in like
// Import → Merge. A blank local workspace with nothing in sync stays
// unjoined and writes nothing, so a fresh install never uploads an empty
// section before the data from your other computers arrives.
// Returns false (not joined), 'same' or 'changed'.
function joinWith(remote) {
  const wasJoined = joined;
  const base = joined ? synced : loadSyncBase(storage);
  if (!base && isBlankWorkspace(ws) && !Object.keys(remote).length) return false;
  const next = joinSync(ws, remote, base);
  const baseSame = wasJoined && sameSyncItems(synced, remote);
  joined = true;
  synced = remote;
  const same = sameSyncItems(toSyncItems(ws), toSyncItems(next)) && next.activeId === ws.activeId;
  if (!same) {
    if (next.activeId !== ws.activeId) resetView();
    ws = next;
    state = activeSection(ws);
  }
  // Save only when something changed. The saved value carries this window's
  // activeId, so saving an unchanged copy would still fire a storage event
  // in another window on another section, which refreshes and saves its
  // own activeId back: an endless loop (PR #9 review).
  if (!same || !baseSame) saveLocal();
  return same ? 'same' : 'changed';
}

async function startSync() {
  let remote;
  try {
    remote = syncItemsOnly(await syncArea.get(null));
  } catch {
    syncArea = null;
    setSaveNote(NOTE_NO_SYNC, false);
    return;
  }
  joinWith(remote);
  queueSync();
}

// Writes run one at a time, each from the latest workspace.
function queueSync() {
  syncPending++;
  syncChain = syncChain.then(flushSync).finally(() => {
    syncPending--;
    if (!syncPending && refreshDue) {
      refreshDue = false;
      refreshFromSync();
    }
  });
}

// Write only the entries that changed.
async function flushSync() {
  if (!syncArea) return;
  if (!joined) {
    let remote;
    try { remote = syncItemsOnly(await syncArea.get(null)); } catch { return; }
    const joinedNow = joinWith(remote);
    if (!joinedNow) {
      syncOk(); // nothing to sync yet
      return;
    }
    if (joinedNow === 'changed') render();
  }
  const desired = toSyncItems(ws, synced);
  const problem = syncProblem(desired);
  if (problem) {
    setSaveNote(syncFailText(problem, desired), true);
    return;
  }
  // Usually set then remove; remove first when old and new together would
  // go over the quota (see syncWriteSteps).
  const steps = syncWriteSteps(synced, desired);
  if (!steps.length) {
    syncOk();
    return;
  }
  syncWrites++;
  try {
    for (const step of steps) {
      if (step.kind === 'set') {
        await syncArea.set(step.items);
        synced = { ...synced, ...step.items };
      } else {
        await syncArea.remove(step.keys);
        const gone = new Set(step.keys);
        synced = Object.fromEntries(Object.entries(synced).filter(([k]) => !gone.has(k)));
      }
    }
    saveLocal();
    syncOk();
  } catch {
    setSaveNote(syncFailText(null), true);
    refreshDue = true; // learn what sync actually holds before the next try
    backoff = true;    // but don't retry straight away: rate limits last a minute
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => { backoff = false; queueSync(); }, 60_000);
  }
}

// Catch up after another computer, tab or the side panel changed something.
// Runs only when no write is in flight, so it never reads a halfway write.
async function refreshFromSync() {
  if (!syncArea) return;
  if (syncPending) { refreshDue = true; return; }
  if (spinning || flying) { remoteWaiting = true; return; }
  const seen = syncWrites;
  let remote;
  try { remote = syncItemsOnly(await syncArea.get(null)); } catch { return; }
  if (syncPending) { refreshDue = true; return; }
  if (seen !== syncWrites) { refreshFromSync(); return; }
  if (spinning || flying) { remoteWaiting = true; return; }
  const result = joinWith(remote);
  if (!result) return;
  if (result === 'changed') render();
  // Local changes that sync doesn't have yet. After a refused write the
  // retry timer (or your next change) does this instead.
  if (!backoff) queueSync();
}

function catchUpAfterBusy() {
  if (!remoteWaiting) return;
  remoteWaiting = false;
  refreshFromSync();
}

// ---------- Rendering ----------

function render() {
  // Rebuilding the lists drops focus from whatever was focused in them; put
  // it back on the editor, or on the rebuilt twin of a list button.
  const focused = document.activeElement;
  const editorFocused = focused?.classList.contains('edit-input');
  rendering = true;
  renderPending = false;
  try {
    if (editing && !findItem(editing.id)) editing = null;
    renderSections();
    renderWheelList();
    renderPile();
    renderUndo();
  } finally {
    rendering = false;
  }
  if (editorFocused && editing) focusEditor();
  else if (focused && !focused.isConnected && focused.dataset?.action) {
    document.querySelector(
      `[data-action="${focused.dataset.action}"][data-id="${CSS.escape(focused.dataset.id)}"]`,
    )?.focus();
  }
  const n = state.wheel.length;
  el.spin.hidden = n === 0;
  // Not `disabled` while spinning: a disabled button drops keyboard focus.
  el.spin.disabled = n === 0;
  el.spin.setAttribute('aria-disabled', String(spinning));
  el.empty.hidden = n > 0;
  // A full Working on & done list blocks picking; say so where you pick.
  el.pickNote.hidden = !(n && isFull(state.pile));
  el.pickNote.textContent = pileFullText();
  renderMode();
  renderCard();
  drawWheel();
}

function make(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const working = (s) => s.pile.filter((p) => !p.done).length;
const findItem = (id) => state.wheel.find((p) => p.id === id) ?? state.pile.find((p) => p.id === id);

// The project's name, or a text field while it's being edited.
function nameNode(p) {
  if (editing?.id !== p.id) return make('span', { className: 'name', textContent: p.name });
  const input = make('input', {
    className: 'edit-input', value: editing.value, maxLength: MAX_NAME_LENGTH, autocomplete: 'off',
  });
  input.dataset.id = p.id;
  input.setAttribute('aria-label', `Edit the name of ${p.name}`);
  input.setAttribute('enterkeyhint', 'done');
  input.setAttribute('aria-describedby', 'edit-hint edit-error');
  if (editing.error) input.setAttribute('aria-invalid', 'true');
  return make('span', { className: 'edit-field' }, [
    input,
    make('span', { className: 'edit-error', id: 'edit-error', textContent: editing.error }),
    make('span', { className: 'edit-hint', id: 'edit-hint', textContent: 'Enter saves · Esc cancels' }),
  ]);
}

function editButton(p, props) {
  const btn = make('button', { type: 'button', ...props });
  btn.dataset.action = 'edit';
  btn.dataset.id = p.id;
  btn.setAttribute('aria-label', `Edit the name of ${p.name}`);
  btn.hidden = editing?.id === p.id;
  return btn;
}

function renderSections() {
  const active = activeSection(ws);
  el.sectionList.replaceChildren(...ws.sections.map((s) => {
    const btn = make('button', { type: 'button', className: 'section-pick' }, [
      make('span', { className: 'section-name', textContent: s.name }),
      make('span', {
        className: 'section-meta',
        textContent: `${s.wheel.length} on the wheel · ${working(s)} working`,
      }),
    ]);
    btn.dataset.id = s.id;
    if (s.id === active.id) btn.setAttribute('aria-current', 'true');
    return make('li', {}, [btn]);
  }));
  el.sectionTitle.textContent = active.name;
  el.sectionDelete.hidden = ws.sections.length < 2;
  // At the section limit "New section" is greyed out but stays focusable,
  // so keyboard and screen-reader users still reach the explanation.
  const full = sectionsFull(ws);
  el.sectionNew.setAttribute('aria-disabled', String(full));
  el.sectionLimit.hidden = !full;
  el.sectionLimit.textContent = full ? sectionLimitText() : '';
  el.sectionNew.title = full ? sectionLimitText() : '';
  revealActiveSection();
}

// In the narrow strip, scroll the active pill into view (sideways only, so
// the page itself doesn't jump).
function revealActiveSection() {
  const pill = el.sectionList.querySelector('[aria-current="true"]');
  if (!pill) return;
  const list = el.sectionList.getBoundingClientRect();
  const box = pill.getBoundingClientRect();
  if (box.left < list.left) el.sectionList.scrollLeft -= list.left - box.left + 8;
  else if (box.right > list.right) el.sectionList.scrollLeft += box.right - list.right + 8;
}

function renderWheelList() {
  const colors = sliceColors(state.wheel.length, Themes.PAINT_COUNT);
  el.wheelCount.textContent = isFull(state.wheel)
    ? `${state.wheel.length} · full` : state.wheel.length;
  el.wheelList.replaceChildren(...state.wheel.map((p, i) => {
    const swatch = make('span', { className: 'swatch' });
    swatch.style.background = `var(--paint-${colors[i] + 1})`; // follows the theme without a redraw
    const remove = make('button', {
      type: 'button', className: 'remove', textContent: '✕', title: 'Remove',
    });
    remove.dataset.action = 'remove';
    remove.dataset.id = p.id;
    remove.setAttribute('aria-label', `Remove ${p.name}`);
    const edit = editButton(p, { className: 'edit', textContent: '✎', title: 'Edit name' });
    return make('li', { className: 'wheel-item' }, [swatch, nameNode(p), edit, remove]);
  }));
}

function renderPile() {
  const doneCount = state.pile.filter((p) => p.done).length;
  // Greyed out with nothing done, but still focusable so the reason can be
  // heard and shown (see the Clear done handler).
  el.clearDone.textContent = `Clear done (${doneCount})`;
  el.clearDone.setAttribute('aria-disabled', String(!doneCount));
  el.clearDone.title = doneCount ? `Delete the ${plural(doneCount, 'done ticket')} in this section` : el.clearHint.textContent;
  if (doneCount) el.clearHint.hidden = true;
  el.pileCount.textContent = state.pile.length
    ? `${doneCount} of ${state.pile.length} done${isFull(state.pile) ? ' · full' : ''}`
    : '';
  el.pileEmpty.hidden = state.pile.length > 0;
  el.pileList.replaceChildren(...state.pile.map((p) => {
    const box = make('input', { type: 'checkbox', checked: p.done });
    box.dataset.action = 'toggle';
    box.dataset.id = p.id;
    box.setAttribute('aria-label', `Mark ${p.name} as done`);
    const toggle = make('label', { className: 'done-toggle' }, [box, make('span', { textContent: 'Done' })]);

    const edit = editButton(p, { className: 'ticket-edit', textContent: 'Edit' });
    const body = make('div', { className: 'ticket-body' }, [
      nameNode(p),
      make('span', { className: 'meta' }, [`Picked ${dateFmt.format(p.pickedAt)}`, edit]),
    ]);

    const back = make('button', { type: 'button', className: 'back', textContent: 'Back to wheel' });
    back.dataset.action = 'back';
    back.dataset.id = p.id;
    back.setAttribute('aria-label', `Put ${p.name} back on the wheel`);

    const remove = make('button', { type: 'button', className: 'ticket-remove', textContent: '✕', title: 'Delete ticket' });
    remove.dataset.action = 'delete';
    remove.dataset.id = p.id;
    remove.setAttribute('aria-label', `Delete ticket ${p.name}`);

    const classes = ['ticket', p.done && 'done', p.id === arrivingId && 'arrive'].filter(Boolean);
    return make('li', { className: classes.join(' ') }, [toggle, body, back, remove]);
  }));
}

// ---------- Swipe mode ----------

function renderMode() {
  const swipe = mode === 'swipe';
  el.modeSpin.setAttribute('aria-pressed', String(!swipe));
  el.modeSwipe.setAttribute('aria-pressed', String(swipe));
  el.wheel.hidden = swipe;
  el.deck.hidden = !swipe;
}

// Keep the card valid: deal one if there's none, or if its project is gone.
function renderCard() {
  if (flying || mode !== 'swipe') return;
  const before = cardId;
  if (!state.wheel.some((p) => p.id === cardId)) {
    ({ id: cardId, deck } = drawCard(deck, state.wheel, rand, cardId));
  }
  const card = state.wheel.find((p) => p.id === cardId);
  el.card.hidden = !card;
  el.deckActions.hidden = !card;
  el.deckEmpty.hidden = Boolean(card);
  if (!card) return;
  el.cardName.textContent = card.name;
  if (cardId !== before && mode === 'swipe') dealAnimation();
}

function dealAnimation() {
  el.card.classList.remove('enter');
  void el.card.offsetWidth;
  el.card.classList.add('enter');
}

function setMode(next) {
  if (mode === next || spinning) return;
  mode = next;
  cardId = null; // each visit starts a fresh shuffle
  deck = [];
  try { storage?.setItem(MODE_KEY, mode); } catch { /* not saved, fine */ }
  render();
}

function setDrag(dx) {
  const w = el.card.offsetWidth || 1;
  el.card.style.transform = dx ? `translateX(${dx}px) rotate(${dx / 18}deg)` : '';
  el.card.style.setProperty('--yes', String(Math.max(0, Math.min(1, dx / (w * 0.35)))));
  el.card.style.setProperty('--no', String(Math.max(0, Math.min(1, -dx / (w * 0.35)))));
}

// Fly the card off to one side, then act on it and deal the next one.
function decide(accept) {
  if (flying || !cardId) return;
  const id = cardId;
  const picked = state.wheel.find((p) => p.id === id);
  if (!picked) return;
  if (accept && isFull(state.pile)) {
    el.card.classList.add('settle');
    setDrag(0);
    el.announce.textContent = pileFullText();
    return;
  }
  const hadFocus = el.deck.contains(document.activeElement);
  flying = true;
  setDrag(accept ? 1 : -1); // shows the stamp even from a button press
  el.card.style.setProperty(accept ? '--yes' : '--no', '1');
  el.card.classList.remove('settle', 'enter');
  el.card.classList.add('fly');
  el.card.style.transform = `translateX(${accept ? 140 : -140}%) rotate(${accept ? 18 : -18}deg)`;

  setTimeout(() => {
    flying = false;
    el.card.classList.remove('fly');
    setDrag(0);
    if (accept) {
      ({ id: cardId, deck } = drawCard(deck, state.wheel.filter((p) => p.id !== id), rand, id));
      arrivingId = id;
      commit(confirmPick(state, id, Date.now()), `${picked.name} moved to working on and done.`);
      arrivingId = null;
    } else {
      ({ id: cardId, deck } = drawCard(deck, state.wheel, rand, id));
      render();
      const next = state.wheel.find((p) => p.id === cardId);
      el.announce.textContent = next && next.id !== id ? `Skipped. Next: ${next.name}.` : 'Skipped.';
    }
    if (cardId) dealAnimation();
    if (hadFocus) (cardId ? el.card : el.input).focus();
    catchUpAfterBusy();
  }, reducedMotion.matches ? 0 : FLY_MS);
}

let drag = null;

el.card.addEventListener('pointerdown', (e) => {
  if (flying || e.button !== 0) return;
  drag = { x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, id: e.pointerId };
  el.card.setPointerCapture(e.pointerId);
  el.card.classList.remove('settle', 'enter');
  el.card.classList.add('dragging');
});

el.card.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  drag.dx = e.clientX - drag.x;
  setDrag(drag.dx);
});

function endDrag(e, cancelled) {
  if (!drag || e.pointerId !== drag.id) return;
  const { dx, t } = drag;
  drag = null;
  el.card.classList.remove('dragging');
  const speed = Math.abs(dx) / Math.max(1, performance.now() - t);
  const far = Math.abs(dx) > el.card.offsetWidth * 0.35;
  const flick = Math.abs(dx) > 40 && speed > 0.6;
  if (!cancelled && (far || flick)) {
    decide(dx > 0);
  } else {
    el.card.classList.add('settle');
    setDrag(0);
  }
}

el.card.addEventListener('pointerup', (e) => endDrag(e, false));
el.card.addEventListener('pointercancel', (e) => endDrag(e, true));
el.card.addEventListener('transitionend', () => el.card.classList.remove('settle'));

el.card.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') { e.preventDefault(); decide(true); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); decide(false); }
});

el.deckYes.addEventListener('click', () => decide(true));
el.deckNo.addEventListener('click', () => decide(false));
el.modeSpin.addEventListener('click', () => setMode('spin'));
el.modeSwipe.addEventListener('click', () => setMode('swipe'));

// ---------- Canvas ----------

function resizeCanvas() {
  const size = el.canvas.clientWidth;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  el.canvas.width = Math.round(size * dpr);
  el.canvas.height = Math.round(size * dpr);
  drawWheel();
}

function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(text.slice(0, mid).trimEnd() + '…').width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return text.slice(0, lo).trimEnd() + '…';
}

function drawWheel(now = performance.now()) {
  const ctx = el.canvas.getContext('2d');
  const size = el.canvas.width;
  if (!size) return;
  const R = size / 2;
  const cx = R;
  const rim = R * 0.09;
  const face = R - rim;

  ctx.clearRect(0, 0, size, size);

  // Frame with marquee bulbs. They chase while the wheel spins.
  ctx.beginPath();
  ctx.arc(cx, cx, R - 1, 0, TAU);
  ctx.fillStyle = theme.panel;
  ctx.fill();

  const bulbs = 24;
  const chase = spinning && !reducedMotion.matches ? Math.floor(now / 85) : null;
  for (let k = 0; k < bulbs; k++) {
    const a = (k / bulbs) * TAU - Math.PI / 2;
    const lit = chase === null || (k + chase) % 3 === 0;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * (R - rim / 2), cx + Math.sin(a) * (R - rim / 2), rim * 0.2, 0, TAU);
    ctx.fillStyle = lit ? theme.accent : theme.bulbOff;
    ctx.shadowColor = lit ? Themes.alpha(theme.accent, 0.8) : 'transparent';
    ctx.shadowBlur = lit ? rim * 0.5 : 0;
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  const n = state.wheel.length;
  if (n === 0) {
    ctx.beginPath();
    ctx.arc(cx, cx, face, 0, TAU);
    ctx.fillStyle = theme.panelRaised;
    ctx.fill();
    ctx.setLineDash([R * 0.02, R * 0.03]);
    ctx.strokeStyle = Themes.alpha(theme.muted, 0.22);
    ctx.lineWidth = Math.max(1, R * 0.006);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * face * 0.62, cx + Math.sin(a) * face * 0.62);
      ctx.lineTo(cx + Math.cos(a) * face * 0.95, cx + Math.sin(a) * face * 0.95);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    return;
  }

  const w = TAU / n;
  const colors = sliceColors(n, theme.paints.length);
  const startOf = (i) => -Math.PI / 2 + rotation + i * w;

  for (let i = 0; i < n; i++) {
    ctx.beginPath();
    ctx.moveTo(cx, cx);
    ctx.arc(cx, cx, face, startOf(i), startOf(i) + w);
    ctx.closePath();
    ctx.fillStyle = theme.paints[colors[i]];
    ctx.fill();
  }

  if (n > 1) {
    ctx.strokeStyle = theme.page;
    ctx.lineWidth = Math.max(2, R * 0.008);
    for (let i = 0; i < n; i++) {
      const a = startOf(i);
      ctx.beginPath();
      ctx.moveTo(cx, cx);
      ctx.lineTo(cx + Math.cos(a) * face, cx + Math.sin(a) * face);
      ctx.stroke();
    }
    // Pegs the pointer clicks past.
    ctx.fillStyle = theme.card;
    for (let i = 0; i < n; i++) {
      const a = startOf(i);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * (face - R * 0.025), cx + Math.sin(a) * (face - R * 0.025), R * 0.012, 0, TAU);
      ctx.fill();
    }
  }

  ctx.beginPath();
  ctx.arc(cx, cx, face, 0, TAU);
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = Math.max(2, R * 0.012);
  ctx.stroke();

  // Labels, read from the hub outward; flipped on the left half so they stay upright.
  const outer = face - R * 0.07;
  const inner = R * 0.27;
  const room = outer - inner;
  const fontSize = Math.max(R * 0.034, Math.min(R * 0.068, w * face * 0.62 * 0.5));
  ctx.fillStyle = theme.ink;
  ctx.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const mid = startOf(i) + w / 2;
    const flip = Math.cos(mid) < 0;
    const name = state.wheel[i].name;
    // Shrink up to 20% to fit before truncating with an ellipsis.
    ctx.font = `700 ${fontSize}px ${FONT}`;
    const natural = ctx.measureText(name).width;
    if (natural > room) {
      ctx.font = `700 ${Math.max(fontSize * 0.8, (fontSize * room) / natural)}px ${FONT}`;
    }
    const label = fitText(ctx, name, room);
    ctx.save();
    ctx.translate(cx, cx);
    ctx.rotate(flip ? mid + Math.PI : mid);
    ctx.textAlign = flip ? 'left' : 'right';
    ctx.fillText(label, flip ? -outer : outer, 0);
    ctx.restore();
  }
}

// ---------- Spinning ----------

// While the wheel spins, the lists and section controls can't be used.
function setBusy(busy) {
  el.side.inert = busy;
  el.sectionsNav.inert = busy;
  el.sectionRename.disabled = busy;
  el.sectionDelete.disabled = busy;
}

function tickPointer() {
  el.pointer.classList.remove('tick');
  void el.pointer.offsetWidth; // restart the animation
  el.pointer.classList.add('tick');
}

function spin() {
  const n = state.wheel.length;
  if (spinning || n === 0 || el.dialog.open) return;
  if (isFull(state.pile)) {
    el.announce.textContent = pileFullText();
    return;
  }

  const index = pickIndex(n, rand);
  const pickedId = state.wheel[index].id;
  const from = rotation;
  const to = targetRotation(rotation, index, n, rand);
  const duration = reducedMotion.matches ? SPIN_MS_REDUCED : SPIN_MS;

  spinning = true;
  setBusy(true);
  el.spin.setAttribute('aria-disabled', 'true');

  const t0 = performance.now();
  let lastIndex = indexAtPointer(from, n);
  const frame = (now) => {
    const t = Math.min(1, (now - t0) / duration);
    rotation = from + (to - from) * easeOutCubic(t);
    const current = indexAtPointer(rotation, n);
    if (current !== lastIndex) {
      lastIndex = current;
      if (!reducedMotion.matches) tickPointer();
    }
    drawWheel(now);
    if (t < 1) requestAnimationFrame(frame);
    else finishSpin(pickedId, to);
  };
  requestAnimationFrame(frame);
}

function finishSpin(pickedId, to) {
  rotation = to % TAU;
  spinning = false;
  setBusy(false);
  render();
  const picked = state.wheel.find((p) => p.id === pickedId);
  if (!picked) {
    catchUpAfterBusy();
    return;
  }
  el.resultName.textContent = picked.name;
  el.dialog.dataset.id = pickedId;
  el.dialog.showModal();
}

// ---------- Events ----------

el.spin.addEventListener('click', spin);

el.keep.addEventListener('click', () => {
  const id = el.dialog.dataset.id;
  const picked = state.wheel.find((p) => p.id === id);
  el.dialog.close();
  if (!picked) return;
  if (isFull(state.pile)) { // filled up in another window meanwhile
    el.announce.textContent = pileFullText();
    return;
  }
  arrivingId = id;
  commit(confirmPick(state, id, Date.now()), `${picked.name} moved to working on and done.`);
  arrivingId = null;
  if (state.wheel.length === 0) el.input.focus();
});

el.again.addEventListener('click', () => {
  el.dialog.close();
  spin();
});

// A change from elsewhere that came in during the spin waits until the
// result dialog is closed, so the pick still refers to the wheel you saw.
el.dialog.addEventListener('close', () => {
  if (!spinning) catchUpAfterBusy();
});

el.form.addEventListener('submit', (e) => {
  e.preventDefault();
  const typed = el.input.value;
  const { state: next, error } = addProject(state, typed);
  if (error === 'empty') {
    el.addError.textContent = 'Type a project name first.';
    return;
  }
  if (error === 'duplicate') {
    el.addError.textContent = `“${typed.trim()}” is already on the wheel.`;
    return;
  }
  if (error === 'full') {
    el.addError.textContent = wheelFullText();
    return;
  }
  el.addError.textContent = '';
  el.input.value = '';
  commit(next, `${next.wheel.at(-1).name} added to the wheel.`);
});

el.input.addEventListener('input', () => { el.addError.textContent = ''; });

// ---------- The 32-item cap ----------

function wheelFullText() {
  const n = state.wheel.length;
  return n > MAX_ITEMS
    ? `This wheel has ${n} projects, over the limit of ${MAX_ITEMS}. Remove ${n - MAX_ITEMS + 1} before adding more.`
    : `The wheel is full: ${MAX_ITEMS} projects at most. Remove one to make room.`;
}

function pileFullText() {
  const n = state.pile.length;
  const size = n > MAX_ITEMS ? `has ${n} tickets, over the limit of ${MAX_ITEMS}` : `is full (${MAX_ITEMS} tickets)`;
  return `Working on & done ${size}. Clear done tickets, delete one with ✕, or put one back on the wheel before picking another.`;
}

const LIST_NAMES = { wheel: 'on the wheel', pile: 'in Working on & done' };

function focusAfterRemoval(list, selector, index, fallback) {
  const items = list.querySelectorAll(selector);
  (items[Math.min(index, items.length - 1)] || fallback).focus();
}

el.wheelList.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action="remove"]');
  if (!btn) return;
  const index = state.wheel.findIndex((p) => p.id === btn.dataset.id);
  const name = state.wheel[index]?.name;
  commit(removeProject(state, btn.dataset.id), `${name} removed.`);
  focusAfterRemoval(el.wheelList, '.remove', index, el.input);
});

el.pileList.addEventListener('change', (e) => {
  if (e.target.dataset.action !== 'toggle') return;
  const id = e.target.dataset.id;
  commit(toggleDone(state, id));
  el.pileList.querySelector(`[data-action="toggle"][data-id="${CSS.escape(id)}"]`)?.focus();
});

// ---------- Editing names ----------

function focusEditor() {
  const input = document.querySelector('.edit-input');
  if (!input) return;
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
}

function focusEditButton(id) {
  document.querySelector(`[data-action="edit"][data-id="${CSS.escape(id)}"]`)?.focus();
}

function startEdit(id) {
  const item = findItem(id);
  if (spinning || !item) return;
  if (editing) finishEdit({ blur: true });
  editing = { id, value: item.name, error: '' };
  render();
  // select() isn't specified to move focus (WebKit doesn't), so focus first.
  const input = document.querySelector('.edit-input');
  input?.focus();
  input?.select();
}

const editErrorText = (error, typed) => (error === 'empty'
  ? 'A project needs a name.'
  : `“${typed.trim()}” is already on the wheel.`);

// Save (or with cancel, drop) the edit. Stores the change but doesn't redraw;
// the caller does. Returns false when the name is rejected and the field
// should stay open. Leaving the field (blur) never keeps it open: a rejected
// name then falls back to the old one.
function finishEdit({ cancel = false, blur = false } = {}) {
  const ed = editing;
  if (!ed) return true;
  const item = findItem(ed.id);
  if (!item || cancel) {
    editing = null;
    return true;
  }
  const { state: next, error } = renameItem(state, ed.id, ed.value);
  if (error && !blur) {
    ed.error = editErrorText(error, ed.value);
    el.announce.textContent = ed.error;
    return false;
  }
  editing = null;
  if (error) {
    el.announce.textContent = `Not saved: ${editErrorText(error, ed.value)} Kept ${item.name}.`;
  } else if (next !== state) {
    store(updateSection(ws, ws.activeId, next));
    el.announce.textContent = `${item.name} renamed to ${findItem(ed.id).name}.`;
  }
  return true;
}

for (const list of [el.wheelList, el.pileList]) {
  list.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action="edit"]');
    if (btn) startEdit(btn.dataset.id);
  });
  list.addEventListener('dblclick', (e) => {
    const id = e.target.closest('li')?.querySelector('[data-action="edit"]')?.dataset.id;
    if (e.target.closest('.name') && id) startEdit(id);
  });
  list.addEventListener('input', (e) => {
    if (!editing || !e.target.classList.contains('edit-input')) return;
    editing.value = e.target.value;
    if (editing.error) {
      editing.error = '';
      e.target.removeAttribute('aria-invalid');
      list.querySelector('.edit-error').textContent = '';
    }
  });
  list.addEventListener('keydown', (e) => {
    if (!editing || !e.target.classList.contains('edit-input')) return;
    if (e.key !== 'Enter' && e.key !== 'Escape') return;
    e.preventDefault();
    const id = editing.id;
    const done = finishEdit({ cancel: e.key === 'Escape' });
    render();
    if (done) focusEditButton(id);
    else focusEditor();
  });
  list.addEventListener('focusout', (e) => {
    if (rendering || !editing || !e.target.classList.contains('edit-input')) return;
    finishEdit({ blur: true });
    // Never redraw here: rebuilding the list would swap out the button being
    // clicked or tapped and the click would be lost. A mouse moves focus
    // between pointerdown and pointerup, so wait for pointerup. A touch tap
    // moves focus after pointerup, in the same task as its click, so wait for
    // the next task. Either way a click that redraws itself clears
    // renderPending. Tab-away focus is restored by render().
    renderPending = true;
    if (!pointerDown) setTimeout(flushRender, 0);
  });
}

function flushRender() {
  if (renderPending) render();
}

document.addEventListener('pointerdown', () => { pointerDown = true; }, true);
for (const type of ['pointerup', 'pointercancel']) {
  document.addEventListener(type, () => {
    pointerDown = false;
    // After the click has run; skipped if the click already redrew.
    setTimeout(flushRender, 0);
  }, true);
}

// ---------- Deleting tickets, with Undo ----------
// A delete is saved (and synced) at once; Undo puts the same tickets back.
// One Undo notice at a time, for UNDO_MS. More deletes in the same section
// join it (Undo restores them all, newest first); a delete in another
// section makes the earlier one final. The notice survives switching
// sections and names its section; Undo restores there. If that section is
// deleted, the notice goes. The countdown pauses while the pointer or focus
// is on the notice. Other windows and computers see the delete straight
// away and the restore after Undo; only this window offers the Undo.

const UNDO_MS = 10_000;
let undo = null; // { sectionId, batches, count, label, timer, deadline, left }
// Deleting an imported theme has its own Undo notice (see "Theme picker").
// Ctrl+Z undoes whichever delete came last.
let themeUndo = null; // { entries, timer, deadline, left, paused }
let lastDelete = null; // 'tickets' or 'theme'

function startUndo(batch, label) {
  if (undo && undo.sectionId !== ws.activeId) endUndo();
  if (undo) {
    undo.batches.push(batch);
    undo.count += batch.items.length;
    undo.label = `${plural(undo.count, 'ticket')} deleted`;
  } else {
    undo = { sectionId: ws.activeId, batches: [batch], count: batch.items.length, label };
  }
  lastDelete = 'tickets';
  armUndo(UNDO_MS);
  renderUndo();
}

function armUndo(ms) {
  clearTimeout(undo.timer);
  undo.left = ms;
  undo.deadline = Date.now() + ms;
  undo.timer = setTimeout(() => endUndo(), ms);
}

function pauseUndo() {
  if (!undo || undo.paused) return;
  clearTimeout(undo.timer);
  undo.left = Math.max(0, undo.deadline - Date.now());
  undo.paused = true;
}

function resumeUndo() {
  if (!undo || !undo.paused) return;
  if (el.undo.matches(':hover') || el.undo.contains(document.activeElement)) return;
  undo.paused = false;
  armUndo(Math.max(undo.left, 3000)); // a moment to read it again
}

function endUndo() {
  if (!undo) return;
  clearTimeout(undo.timer);
  const hadFocus = el.undo.contains(document.activeElement);
  undo = null;
  renderUndo();
  if (hadFocus) el.clearDone.focus();
}

function renderUndo() {
  if (undo && !ws.sections.some((s) => s.id === undo.sectionId)) {
    clearTimeout(undo.timer);
    undo = null;
  }
  el.undo.hidden = !undo;
  if (!undo) return;
  const section = ws.sections.find((s) => s.id === undo.sectionId);
  el.undoText.textContent = `${undo.label} from “${section.name}”.`;
}

function doUndo() {
  if (!undo) return;
  const { sectionId, batches } = undo;
  clearTimeout(undo.timer);
  undo = null;
  const section = ws.sections.find((s) => s.id === sectionId);
  if (!section) {
    renderUndo();
    return;
  }
  let data = { wheel: section.wheel, pile: section.pile };
  let restored = 0;
  for (const batch of [...batches].reverse()) {
    const r = restoreTickets(data, batch);
    data = r.state;
    restored += r.restored;
  }
  const where = sectionId === ws.activeId ? '' : ` in “${section.name}”`;
  commitWs(updateSection(ws, sectionId, data), restored
    ? `Undone: ${plural(restored, 'ticket')} back${where}.`
    : 'Nothing to undo: those tickets are already back.');
  const first = batches.flatMap((b) => b.items)[0];
  const back = first && el.pileList.querySelector(`[data-action="delete"][data-id="${CSS.escape(first.id)}"]`);
  (back ?? el.clearDone).focus();
}

el.undoBtn.addEventListener('click', doUndo);
el.undo.addEventListener('pointerenter', pauseUndo);
el.undo.addEventListener('pointerleave', () => setTimeout(resumeUndo, 0));
el.undo.addEventListener('focusin', pauseUndo);
el.undo.addEventListener('focusout', () => setTimeout(resumeUndo, 0));

// Ctrl+Z / ⌘Z undoes a delete, except while typing in a field.
document.addEventListener('keydown', (e) => {
  if (!undo || e.key.toLowerCase() !== 'z' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
  // One press undoes one delete: the theme picker's handler takes it when a
  // theme was deleted last, and stays out (defaultPrevented) otherwise.
  if (e.defaultPrevented || (themeUndo && lastDelete === 'theme')) return;
  if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
  if (document.querySelector('dialog[open]')) return;
  e.preventDefault();
  doUndo();
});

const UNDO_HINT = 'Undo with the Undo button or Ctrl+Z within 10 seconds.';

el.clearDone.addEventListener('click', () => {
  const { state: next, batch } = clearDone(state);
  if (!batch) {
    el.clearHint.hidden = false;
    el.announce.textContent = el.clearHint.textContent;
    return;
  }
  const n = batch.items.length;
  commit(next, `Cleared ${plural(n, 'done ticket')}. ${UNDO_HINT}`);
  startUndo(batch, `Cleared ${plural(n, 'done ticket')}`);
  el.undoBtn.focus();
});

el.pileList.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action="delete"]');
  if (!btn) return;
  const index = state.pile.findIndex((p) => p.id === btn.dataset.id);
  const { state: next, batch } = deleteTickets(state, [btn.dataset.id]);
  if (!batch) return;
  const name = batch.items[0].name;
  commit(next, `Deleted “${name}”. ${UNDO_HINT}`);
  startUndo(batch, `Deleted “${name}”`);
  focusAfterRemoval(el.pileList, '.ticket-remove', index, el.undoBtn);
});

el.pileList.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action="back"]');
  if (!btn) return;
  const index = state.pile.findIndex((p) => p.id === btn.dataset.id);
  const name = state.pile[index]?.name;
  if (isFull(state.wheel)) {
    el.addError.textContent = `${name} can’t go back: ${wheelFullText()}`;
    el.announce.textContent = el.addError.textContent;
    return;
  }
  commit(returnToWheel(state, btn.dataset.id), `${name} is back on the wheel.`);
  focusAfterRemoval(el.pileList, '.back', index, el.input);
});

// ---------- Backup and import ----------

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const describe = (s) => `${s.wheel.length} on the wheel, ${plural(s.pile.length, 'ticket')}`;
function describeWs(w) {
  const wheel = w.sections.reduce((n, s) => n + s.wheel.length, 0);
  const pile = w.sections.reduce((n, s) => n + s.pile.length, 0);
  return `${plural(w.sections.length, 'section')} with ${wheel} on the wheel and ${plural(pile, 'ticket')}`;
}

function setStatus(message, isError = false) {
  el.backupStatus.textContent = message;
  el.backupStatus.classList.toggle('warn', isError);
}

el.exportBtn.addEventListener('click', () => {
  const now = new Date();
  const blob = new Blob([exportWorkspace(ws, now.getTime())], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = make('a', { href: url, download: exportFileName(now) });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
  setStatus(`Exported ${describeWs(ws)}.`);
});

el.importBtn.addEventListener('click', () => el.importFile.click());

el.importFile.addEventListener('change', async () => {
  const file = el.importFile.files[0];
  el.importFile.value = ''; // so choosing the same file again still fires
  if (!file) return;
  if (file.size > MAX_IMPORT_BYTES) {
    setStatus('That file is too big to be a spinwheel backup or name list.', true);
    return;
  }
  let text;
  try {
    text = await file.text();
  } catch {
    setStatus('Couldn’t read that file.', true);
    return;
  }
  const name = file.name.toLowerCase();
  if (name.endsWith('.json') || text.trimStart().replace(/^﻿/, '').startsWith('{')) {
    importBackup(text);
  } else {
    importNames(text, name.endsWith('.csv'));
  }
});

function importBackup(text) {
  const parsed = parseAnyBackup(text);
  if (!parsed) {
    setStatus(/"format"\s*:\s*"spinwheel-theme"/.test(text)
      ? 'That’s a theme file, not a backup. Import it with “Import theme…” in the theme picker at the top.'
      : 'That file isn’t a spinwheel backup.', true);
    return;
  }
  const section = activeSection(ws);
  if (parsed.kind === 'single') {
    const incoming = parsed.state;
    if (isEmptySection(incoming)) {
      setStatus('That backup has no projects in it.', true);
      return;
    }
    if (isEmptySection(section)) {
      commit(incoming);
      setStatus(`Imported ${describe(incoming)} into “${section.name}”.`);
      return;
    }
    el.importTitle.textContent = describe(incoming);
    el.importText.textContent = `This backup is from before sections. Merge adds its projects to “${section.name}”. `
      + `Replace swaps what’s in “${section.name}” for it. Your other sections stay as they are.`;
  } else {
    if (isBlankWorkspace(ws)) {
      replaceWorkspace(parsed.ws);
      setStatus(`Imported ${describeWs(parsed.ws)}.`);
      return;
    }
    el.importTitle.textContent = describeWs(parsed.ws);
    el.importText.textContent = 'Merge keeps your sections and adds what’s new: a section with the same name '
      + 'gets the new projects, the others come in as new sections. Replace swaps all your sections for the ones in the file.';
  }
  pendingImport = parsed;
  el.importDialog.returnValue = '';
  el.importDialog.showModal();
}

function mergeStatus(added, already, addedSections = 0, leftOut = 0) {
  const out = leftOut ? ` Left out ${leftOut} that didn’t fit.` : '';
  if (!added && !addedSections) return `Nothing new: everything in that backup is already here.${out}`;
  const sections = addedSections ? ` in ${plural(addedSections, 'new section')}` : '';
  const here = already ? ` ${already} ${already === 1 ? 'was' : 'were'} already here.` : '';
  return `Added ${plural(added, 'project')}${sections} from the backup.${here}${out}`;
}

const countItems = (s) => s.wheel.length + s.pile.length;
const countLeftOut = (skipped) => skipped.reduce((n, g) => n + g.names.length, 0);

// ---- Lists over 32: ask, then "Import what fits" ----
// `attempt(fit)` works out an import without changing anything and returns
// { over, skipped, commit(), status }. Without `fit` and nothing over the
// cap it's committed straight away; otherwise the fit dialog asks first.
let pendingFit = null;

function tryImport(attempt) {
  const r = attempt(false);
  if (!r.over.length) {
    r.commit();
    setStatus(r.status);
    el.importBtn.focus();
    return;
  }
  pendingFit = attempt;
  const parts = r.over.map((o) => `“${o.name}” would have ${o.count} ${LIST_NAMES[o.list]}`);
  el.fitText.textContent = `${parts.join('; ')}. Each list holds at most ${MAX_ITEMS}. `
    + `Import what fits adds new projects until each list is full and shows what was left out. Cancel changes nothing.`;
  el.fitDialog.returnValue = '';
  el.fitDialog.showModal();
}

el.fitDialog.addEventListener('close', () => {
  const attempt = pendingFit;
  pendingFit = null;
  if (!attempt) return;
  if (el.fitDialog.returnValue !== 'fit') {
    setStatus('Import cancelled. Nothing was changed.');
    el.importBtn.focus();
    return;
  }
  const r = attempt(true);
  r.commit();
  setStatus(r.status, r.skipped.length > 0);
  if (r.skipped.length) showSkipped(r.skipped);
  else el.importBtn.focus();
});

function skippedReport(skipped) {
  return skipped.map((g) => `${g.name} · ${g.list === 'wheel' ? 'On the wheel' : 'Working on & done'}\n`
    + g.names.map((n) => `- ${n}`).join('\n')).join('\n\n');
}

function showSkipped(skipped) {
  const n = countLeftOut(skipped);
  el.skippedTitle.textContent = `${plural(n, 'project')} didn’t fit`;
  el.skippedText.value = skippedReport(skipped);
  el.copyStatus.textContent = '';
  el.skippedDialog.returnValue = '';
  el.skippedDialog.showModal();
}

el.skippedCopy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(el.skippedText.value);
    el.copyStatus.textContent = 'Copied.';
  } catch {
    // No clipboard access (e.g. plain http): select it for Ctrl+C instead.
    el.skippedText.focus();
    el.skippedText.select();
    el.copyStatus.textContent = 'Selected: press Ctrl+C (⌘C on a Mac) to copy.';
  }
});

el.skippedDialog.addEventListener('close', () => el.importBtn.focus());

// ---- Merging a backup with sections ----

function mergeWithPlan(incoming, plan) {
  const considered = plan.filter((p) => p.action !== 'skip')
    .reduce((n, p) => n + countItems(incoming.sections.find((s) => s.id === p.id)), 0);
  tryImport((fit) => {
    const r = applyImportPlan(ws, incoming, plan, { fit });
    const leftOut = countLeftOut(r.skipped);
    return {
      over: r.over,
      skipped: r.skipped,
      commit: () => commitWs(r.ws),
      status: mergeStatus(r.added, considered - r.added - leftOut, r.addedSections, leftOut),
    };
  });
}

// Too many sections: one row per incoming section with a choice of where
// it goes, a live count, and Import enabled only when the result fits.
let pendingPlan = null;
const planValue = (p) => (p.action === 'merge' || p.action === 'replace' ? `${p.action}:${p.target}` : p.action);

function openPlanDialog(incoming, plan) {
  pendingPlan = { incoming, plan: plan.map((p) => ({ ...p })) };
  el.planLead.textContent = `This backup has ${plural(incoming.sections.length, 'section')}, and you can have at most `
    + `${MAX_SECTIONS}. For each one, choose to merge it into one of yours, replace one of yours with it, `
    + `add it as a new section, or skip it.`;
  el.planList.replaceChildren(...incoming.sections.map((inc, i) => {
    const select = make('select', { id: `plan-${i}` });
    select.dataset.index = i;
    const option = (value, text) => make('option', { value, textContent: text });
    select.append(
      make('optgroup', { label: 'Merge into' }, ws.sections.map((s) => option(`merge:${s.id}`, `Merge into “${s.name}”`))),
      make('optgroup', { label: 'Replace' }, ws.sections.map((s) => option(`replace:${s.id}`, `Replace “${s.name}”`))),
      option('new', 'Add as a new section'),
      option('skip', 'Skip'),
    );
    select.value = planValue(pendingPlan.plan[i]);
    const label = make('label', { htmlFor: select.id }, [
      `“${inc.name}”`,
      make('span', { className: 'plan-meta', textContent: describe(inc) }),
    ]);
    return make('li', {}, [label, select]);
  }));
  updatePlanCount();
  el.planDialog.returnValue = '';
  el.planDialog.showModal();
}

function updatePlanCount() {
  const { count, error } = checkImportPlan(ws, pendingPlan.plan);
  let text = `${count} of ${MAX_SECTIONS} sections`;
  if (error === 'sections') text += ' — too many. Skip some, or merge them into your sections.';
  else if (error === 'replace-twice') text += ' — two sections would replace the same one. Pick a different choice for one.';
  else if (error) text += ' — choose a section for each row.';
  else if (count > MAX_SECTIONS) text += ' (you already had more; no new ones are added)';
  el.planCount.textContent = text;
  el.planCount.classList.toggle('warn', Boolean(error));
  el.planImport.disabled = Boolean(error);
}

el.planList.addEventListener('change', (e) => {
  const select = e.target.closest('select');
  if (!select || !pendingPlan) return;
  const [action, target = null] = select.value.split(/:(.*)/s);
  pendingPlan.plan[Number(select.dataset.index)] = { ...pendingPlan.plan[select.dataset.index], action, target };
  updatePlanCount();
});

el.planDialog.addEventListener('close', () => {
  const pending = pendingPlan;
  pendingPlan = null;
  if (!pending) return;
  if (el.planDialog.returnValue !== 'import' || checkImportPlan(ws, pending.plan).error) {
    setStatus('Import cancelled. Nothing was changed.');
    el.importBtn.focus();
    return;
  }
  mergeWithPlan(pending.incoming, pending.plan);
});

el.importDialog.addEventListener('close', () => {
  const parsed = pendingImport;
  pendingImport = null;
  if (!parsed) return;
  const choice = el.importDialog.returnValue;
  if (choice !== 'replace' && choice !== 'merge') {
    setStatus('Import cancelled.');
    el.importBtn.focus();
  } else if (parsed.kind === 'single') {
    const incoming = parsed.state;
    const name = activeSection(ws).name;
    if (choice === 'replace') {
      commit(incoming);
      setStatus(`Replaced “${name}” with the backup: ${describe(incoming)}.`);
      el.importBtn.focus();
      return;
    }
    tryImport((fit) => {
      const r = mergeBackup(state, incoming, { fit });
      const skipped = ['wheel', 'pile'].filter((l) => r.skipped[l].length)
        .map((list) => ({ name, list, names: r.skipped[list] }));
      const leftOut = countLeftOut(skipped);
      return {
        over: r.over.map((list) => ({ name, list, count: r.state[list].length })),
        skipped,
        commit: () => commit(r.state),
        status: mergeStatus(r.added, countItems(incoming) - r.added - leftOut, 0, leftOut),
      };
    });
  } else if (choice === 'replace') {
    replaceWorkspace(parsed.ws);
    setStatus(`Replaced with the backup: ${describeWs(parsed.ws)}.`);
    el.importBtn.focus();
  } else {
    const plan = defaultImportPlan(ws, parsed.ws);
    if (checkImportPlan(ws, plan).error === 'sections') openPlanDialog(parsed.ws, plan);
    else mergeWithPlan(parsed.ws, plan);
  }
});

function importNames(text, csv) {
  const names = parseNameList(text, { csv });
  if (!names.length) {
    setStatus('No project names found in that file.', true);
    return;
  }
  const section = activeSection(ws).name;
  const where = `the “${section}” wheel`;
  const first = addNames(state, names);
  if (!first.added && !first.full) {
    setStatus(`Nothing new: ${names.length === 1 ? 'that project is' : `all ${names.length} are`} already on ${where}.`);
    return;
  }
  tryImport((fit) => {
    const r = addNames(state, names);
    const already = r.skipped ? ` Skipped ${r.skipped} already on it.` : '';
    const out = r.full ? ` Left out ${r.full} that didn’t fit.` : '';
    return {
      over: !fit && r.full ? [{ name: section, list: 'wheel', count: state.wheel.length + r.added + r.full }] : [],
      skipped: r.full ? [{ name: section, list: 'wheel', names: r.fullNames }] : [],
      commit: () => { if (r.added) commit(r.state); },
      status: `Added ${plural(r.added, 'project')} to ${where}.${already}${out}`,
    };
  });
}

// ---------- Sections ----------

// A fresh view for a different section: wheel at rest, new shuffle.
function resetView() {
  rotation = 0;
  deck = [];
  cardId = null;
  editing = null;
  el.addError.textContent = '';
}

function replaceWorkspace(next) {
  resetView();
  commitWs(next);
}

function focusActiveSection() {
  el.sectionList.querySelector('[aria-current="true"]')?.focus();
}

function switchSection(id) {
  if (spinning || flying || id === ws.activeId) return;
  resetView();
  commitWs(selectSection(ws, id), `Now in ${activeSection(ws).name}.`);
}

el.sectionList.addEventListener('click', (e) => {
  const btn = e.target.closest('.section-pick');
  if (!btn) return;
  switchSection(btn.dataset.id);
  focusActiveSection();
});

// One dialog names a new section or renames the current one.
let sectionDialogMode = 'new';

function sectionLimitText() {
  const n = ws.sections.length;
  return n > MAX_SECTIONS
    ? `You have ${n} sections; ${MAX_SECTIONS} is the most. Delete ${n - MAX_SECTIONS + 1} to add another.`
    : `${MAX_SECTIONS} sections is the most. Delete one to add another.`;
}

function openSectionDialog(dialogMode) {
  if (spinning) return;
  if (dialogMode === 'new' && sectionsFull(ws)) {
    el.announce.textContent = sectionLimitText();
    return;
  }
  sectionDialogMode = dialogMode;
  const renaming = dialogMode === 'rename';
  el.sectionLead.textContent = renaming ? 'Rename section' : 'New section';
  el.sectionSave.textContent = renaming ? 'Rename' : 'Create';
  el.sectionName.value = renaming ? activeSection(ws).name : '';
  el.sectionError.textContent = '';
  el.sectionDialog.returnValue = '';
  el.sectionDialog.showModal();
  el.sectionName.select();
}

el.sectionNew.addEventListener('click', () => openSectionDialog('new'));
el.sectionRename.addEventListener('click', () => openSectionDialog('rename'));
el.sectionName.addEventListener('input', () => { el.sectionError.textContent = ''; });

el.sectionForm.addEventListener('submit', (e) => {
  if (e.submitter?.value === 'cancel') return;
  const typed = el.sectionName.value;
  const renaming = sectionDialogMode === 'rename';
  const r = renaming ? renameSection(ws, ws.activeId, typed) : addSection(ws, typed);
  if (r.error) {
    e.preventDefault();
    el.sectionError.textContent = r.error === 'empty' ? 'Give the section a name first.'
      : r.error === 'full' ? sectionLimitText()
        : `There’s already a section called “${typed.trim()}”.`;
    el.sectionName.focus();
    return;
  }
  if (!renaming) resetView();
  commitWs(r.ws, renaming
    ? `Section renamed to ${activeSection(r.ws).name}.`
    : `${activeSection(r.ws).name} created. Add projects to its wheel.`);
});

el.sectionDialog.addEventListener('close', () => {
  if (el.sectionDialog.returnValue !== 'save') return;
  if (sectionDialogMode === 'new') el.input.focus();
  else el.sectionRename.focus();
});

el.sectionDelete.addEventListener('click', () => {
  if (spinning || ws.sections.length < 2) return;
  const section = activeSection(ws);
  el.deleteTitle.textContent = `“${section.name}”`;
  el.deleteText.textContent = isEmptySection(section)
    ? 'It’s empty, so nothing else goes with it.'
    : `Everything in it goes too (${describe(section)}). This can’t be undone, so export first if you might want it back.`;
  el.deleteDialog.dataset.id = section.id;
  el.deleteDialog.returnValue = '';
  el.deleteDialog.showModal();
});

el.deleteDialog.addEventListener('close', () => {
  const id = el.deleteDialog.dataset.id;
  if (el.deleteDialog.returnValue !== 'delete') return;
  const gone = ws.sections.find((s) => s.id === id);
  if (!gone) return;
  const next = removeSection(ws, id);
  resetView();
  commitWs(next, `${gone.name} deleted. Now in ${activeSection(next).name}.`);
  focusActiveSection();
});

// ---------- Theme picker ----------

// A button that opens a short list of radio buttons, one per theme: the
// built-in ones, then "Your themes" (imported from theme files, each with a
// delete button), then Import and Export. Radios bring arrow keys, "3 of 7"
// and "checked" for screen readers with them.
function themeRow(t) {
  const radio = make('input', { type: 'radio', name: 'theme', value: t.id });
  // Colours and names of an imported theme come from a file: the colours
  // are validated #RRGGBB, the name is only ever set as text.
  const chips = make('span', { className: 'theme-chips' },
    [t.page, t.accent, t.paints[0], t.paints[2], t.card].map((color) => {
      const chip = make('i');
      chip.style.background = color;
      return chip;
    }));
  chips.setAttribute('aria-hidden', 'true');
  const label = make('label', { className: 'theme-option' },
    [radio, chips, make('span', { className: 'theme-option-name', textContent: t.name })]);
  if (!t.custom) return label;
  const del = make('button', { type: 'button', className: 'theme-delete', textContent: '✕', title: 'Delete this theme' });
  del.dataset.id = t.id;
  del.setAttribute('aria-label', `Delete theme ${t.name}`);
  return make('div', { className: 'theme-row' }, [label, del]);
}

el.themeBuiltIn.append(...Themes.themes.map(themeRow));

const themeRadios = () => [...el.themeMenu.querySelectorAll('input[name="theme"]')];
const themeRadio = (id) => themeRadios().find((r) => r.value === id);
const isImported = (id) => Themes.customThemes.some((t) => t.id === id);

// Rebuild "Your themes". Focus stays on the same theme's radio or delete
// button if it is still there.
function renderCustomThemes() {
  const active = document.activeElement;
  const focused = el.themeCustom.contains(active)
    ? { id: active.value || active.dataset.id, del: active.classList.contains('theme-delete') }
    : null;
  el.themeCustom.replaceChildren(el.themeCustom.firstElementChild, ...Themes.customThemes.map(themeRow));
  el.themeCustom.hidden = Themes.customThemes.length === 0;
  renderTheme();
  if (!focused) return;
  const again = focused.del
    ? el.themeCustom.querySelector(`.theme-delete[data-id="${CSS.escape(focused.id)}"]`)
    : themeRadio(focused.id);
  (again ?? themeRadios().find((r) => r.checked) ?? el.themeImport).focus();
}

function renderTheme() {
  el.themeName.textContent = theme.name;
  for (const radio of themeRadios()) radio.checked = radio.value === theme.id;
}

// Show a theme here. Only repaints colours: the lists aren't rebuilt, so a
// name being edited stays as it is, and nothing is saved. False when that
// theme, with those colours, is already showing.
function showTheme(id) {
  const next = Themes.resolveTheme(id);
  if (next === theme) return false;
  const same = Themes.sameTheme(next, theme);
  theme = Themes.applyTheme(next.id);
  renderTheme();
  if (!same) drawWheel();
  return !same;
}

const NOT_KEPT = ' This browser blocks saving, so it lasts until you close the tab.';

// The user's choice: kept on this computer only (not in the workspace, sync
// or backups), and picked up by this browser's other windows.
function chooseTheme(id) {
  if (!showTheme(id)) return;
  const saved = Themes.saveTheme(storage, theme.id);
  el.themeStatus.textContent = '';
  el.announce.textContent = `Theme: ${theme.name}.${saved ? '' : NOT_KEPT}`;
}

function openThemeMenu(open, refocus = false) {
  el.themeMenu.hidden = !open;
  el.themeButton.setAttribute('aria-expanded', String(open));
  if (open) themeRadios().find((r) => r.checked)?.focus();
  else if (refocus) el.themeButton.focus();
}

el.themeButton.addEventListener('click', () => openThemeMenu(el.themeMenu.hidden));
el.themeMenu.addEventListener('change', (e) => {
  if (e.target.name === 'theme') chooseTheme(e.target.value); // not the file input
});
el.theme.addEventListener('keydown', (e) => {
  if (el.themeMenu.hidden) return;
  if (e.key === 'Escape' || (e.key === 'Enter' && e.target.name === 'theme')) {
    e.preventDefault();
    openThemeMenu(false, true);
  } else if (e.key === 'Delete' && e.target.name === 'theme' && isImported(e.target.value)) {
    e.preventDefault();
    deleteTheme(e.target.value, true);
  }
});
// Tabbing or clicking away closes the list.
el.theme.addEventListener('focusout', (e) => {
  // No relatedTarget: a press on a row, which blurs before it focuses the radio.
  if (e.relatedTarget && !el.theme.contains(e.relatedTarget)) openThemeMenu(false);
});
document.addEventListener('pointerdown', (e) => {
  if (!el.theme.contains(e.target)) openThemeMenu(false);
});

// ---- Imported themes ----
// Themes read from theme files (format: knowledge/architecture/theme-file-format.md).
// They live in this browser only, under their own key: never in the
// workspace, so store(), sync and the backup don't know about them.

// Shown in the picker and read out. The line in the picker is plain text:
// #announce is the one live region, so nothing is spoken twice, and it also
// works while the picker is closed (Ctrl+Z).
function setThemeStatus(message) {
  el.themeStatus.textContent = message;
  el.announce.textContent = message;
}

// Keep a changed list: in this page, and in storage if the browser allows.
function keepCustomThemes(list) {
  Themes.setCustomThemes(list);
  const saved = Themes.saveCustomThemes(storage, list);
  renderCustomThemes();
  return saved;
}

function downloadText(text, fileName) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = make('a', { href: url, download: fileName });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

el.themeExport.addEventListener('click', () => {
  const fileName = Themes.themeFileName(theme);
  downloadText(Themes.exportThemeFile(theme), fileName);
  setThemeStatus(`Exported “${theme.name}” as ${fileName}. Change its name and colours, then import it as your own theme.`);
});

// One dialog for everything an import has to say or ask. `buttons` are
// [value, label, 'primary' | 'focus' | '']; resolves with the chosen value,
// or '' when it is closed with Escape.
let themeDialogDone = null;

function askTheme({ title, text, items = [], buttons }) {
  el.themeDialogTitle.textContent = title;
  el.themeDialogText.textContent = text;
  el.themeDialogList.replaceChildren(...items.map((item) => make('li', { textContent: item })));
  el.themeDialogList.hidden = items.length === 0;
  el.themeDialogList.scrollTop = 0;
  el.themeDialogActions.replaceChildren(...buttons.map(([value, label, kind = '']) => {
    const button = make('button', { value, textContent: label });
    if (kind.includes('primary')) button.className = 'primary';
    if (kind.includes('focus')) button.autofocus = true;
    return button;
  }));
  el.themeDialog.returnValue = '';
  el.themeDialog.showModal();
  return new Promise((resolve) => { themeDialogDone = resolve; });
}

el.themeDialog.addEventListener('close', () => {
  const done = themeDialogDone;
  themeDialogDone = null;
  done?.(el.themeDialog.returnValue);
});

const CLOSE = [['close', 'Close', 'primary focus']];

el.themeImport.addEventListener('click', () => {
  if (spinning || flying) {
    setThemeStatus('Wait for the wheel to stop, then import.');
    return;
  }
  el.themeFile.click();
});

el.themeFile.addEventListener('change', async () => {
  const file = el.themeFile.files[0];
  el.themeFile.value = ''; // so choosing the same file again still fires
  if (!file) return;
  let text = null;
  // The size is checked before the file is read, and again by the validator.
  let problem = Themes.fileTooBig(file.size);
  if (!problem) {
    try { text = await file.text(); } catch { problem = 'The file could not be read.'; }
  }
  const message = await importTheme(problem ? { ok: false, problems: [problem], notes: [] } : Themes.parseThemeFile(text), file.name);
  // Back in the picker, on the theme that is now chosen.
  openThemeMenu(true);
  if (message) setThemeStatus(message);
});

// Take a parsed theme file through the questions an import can raise.
// Nothing is stored until the last answer is in. Returns what to tell the
// user afterwards.
async function importTheme(result, fileName) {
  if (!result.ok) {
    const n = result.problems.length;
    await askTheme({
      title: 'That file can’t be imported',
      text: `“${fileName}” has ${n === 1 ? 'a problem' : `${n} problems`}. Nothing was imported.`,
      items: [...result.problems, ...result.notes],
      buttons: CLOSE,
    });
    return 'Nothing was imported.';
  }

  const notes = [...result.notes];
  let fields = result.theme;
  const name = Themes.importName(fields.name);
  if (name !== fields.name) {
    notes.push(`“${fields.name}” is the name of a built-in theme, so yours is called “${name}”.`);
    fields = { ...fields, name };
  }

  const full = () => Themes.customThemes.length >= Themes.MAX_CUSTOM;
  const fullDialog = () => askTheme({
    title: `You have ${Themes.MAX_CUSTOM} imported themes, the most this app keeps`,
    text: `Delete one under “Your themes” in the theme picker (the ✕ beside it), then import “${fields.name}” again. Nothing was imported.`,
    buttons: CLOSE,
  });
  if (full() && !Themes.findCustomByName(Themes.customThemes, fields.name)) {
    await fullDialog();
    return 'Nothing was imported.';
  }

  const low = Themes.contrastProblems(fields);
  if (low.length) {
    const answer = await askTheme({
      title: 'Some colours may be hard to read',
      text: `In “${fields.name}”, ${low.length === 1 ? 'one colour pair has' : `${low.length} colour pairs have`} less contrast than the built-in themes keep (WCAG AA). Each line names the two colours, their contrast and what AA needs. You can import it anyway and fix the colours later.`,
      items: low.map(Themes.contrastText),
      buttons: [['import', 'Import anyway', 'primary'], ['cancel', 'Cancel', 'focus']],
    });
    if (answer !== 'import') return 'Nothing was imported.';
  }

  // Looked up only now: another window may have changed the list meanwhile.
  let replaceId = null;
  const clash = Themes.findCustomByName(Themes.customThemes, fields.name);
  if (clash) {
    const other = Themes.freeThemeName(Themes.customThemes, fields.name);
    const answer = await askTheme(full() ? {
      title: `You already have a theme called “${clash.name}”`,
      text: `Replace it with this file? You have ${Themes.MAX_CUSTOM} imported themes, the most this app keeps, so both can’t be kept.`,
      buttons: [['replace', 'Replace', 'primary'], ['cancel', 'Cancel', 'focus']],
    } : {
      title: `You already have a theme called “${clash.name}”`,
      text: `Replace it with this file, or keep both? Keep both imports this one as “${other}”.`,
      buttons: [['replace', 'Replace', 'primary'], ['both', 'Keep both'], ['cancel', 'Cancel', 'focus']],
    });
    if (answer === 'replace') replaceId = clash.id;
    else if (answer === 'both') fields = { ...fields, name: Themes.freeThemeName(Themes.customThemes, fields.name) };
    else return 'Nothing was imported.';
  }

  let list = Themes.customThemes;
  let change = replaceId ? Themes.replaceCustomTheme(list, replaceId, fields) : null;
  // The one to replace was deleted in another window meanwhile: add it instead.
  if (!change || change.error) change = Themes.addCustomTheme(list, fields, Themes.newCustomId(list, rand));
  if (change.error) {
    await fullDialog();
    return 'Nothing was imported.';
  }
  const replaced = replaceId && change.theme.id === replaceId;
  endThemeUndo(); // an import makes an earlier delete final
  // The list first, then the choice: another window reads them in that order.
  const savedList = keepCustomThemes(change.list);
  showTheme(change.theme.id);
  const savedChoice = Themes.saveTheme(storage, theme.id);
  return [
    `${replaced ? 'Replaced' : 'Imported'} “${theme.name}”. It is now the theme.`,
    ...notes,
  ].join(' ') + (savedList && savedChoice ? '' : NOT_KEPT);
}

// ---- Deleting an imported theme, with Undo ----
// Same pattern as tickets: the delete is saved at once and other windows
// follow; for UNDO_MS this window offers Undo (button in the list, or
// Ctrl+Z). More deletes join the notice and are undone together. The
// countdown pauses while the pointer or focus is on the notice. Built-in
// themes have no delete button.

function deleteTheme(id, fromRadio = false) {
  const { list, removed, index } = Themes.removeCustomTheme(Themes.customThemes, id);
  if (!removed) return;
  const wasActive = theme.id === id;
  const row = [...el.themeCustom.querySelectorAll('.theme-delete')].findIndex((b) => b.dataset.id === id);
  // Deleting the theme in use falls back to the default. The choice is saved
  // before the list, so no window ever looks up a theme that is gone.
  if (wasActive) {
    Themes.saveTheme(storage, Themes.DEFAULT_THEME);
    showTheme(Themes.DEFAULT_THEME);
  }
  const saved = keepCustomThemes(list);

  if (themeUndo) clearTimeout(themeUndo.timer);
  themeUndo = { entries: [...(themeUndo?.entries ?? []), { theme: removed, index, wasActive }] };
  lastDelete = 'theme';
  armThemeUndo(UNDO_MS);
  renderThemeUndo();
  setThemeStatus('');
  el.announce.textContent = `Deleted theme “${removed.name}”.${wasActive ? ` Theme: ${theme.name}.` : ''} ${UNDO_HINT}${saved ? '' : NOT_KEPT}`;
  // From the ✕: on to the next theme's ✕. From the Delete key on a radio:
  // focus is already on the chosen theme's radio.
  if (fromRadio) return;
  const buttons = el.themeCustom.querySelectorAll('.theme-delete');
  (buttons[Math.min(row, buttons.length - 1)] ?? el.themeUndoBtn).focus();
}

function armThemeUndo(ms) {
  clearTimeout(themeUndo.timer);
  themeUndo.paused = false;
  themeUndo.left = ms;
  themeUndo.deadline = Date.now() + ms;
  themeUndo.timer = setTimeout(() => endThemeUndo(), ms);
}

function pauseThemeUndo() {
  if (!themeUndo || themeUndo.paused) return;
  clearTimeout(themeUndo.timer);
  themeUndo.left = Math.max(0, themeUndo.deadline - Date.now());
  themeUndo.paused = true;
}

function resumeThemeUndo() {
  if (!themeUndo || !themeUndo.paused) return;
  if (el.themeUndo.matches(':hover') || el.themeUndo.contains(document.activeElement)) return;
  armThemeUndo(Math.max(themeUndo.left, 3000)); // a moment to read it again
}

function endThemeUndo() {
  if (!themeUndo) return;
  clearTimeout(themeUndo.timer);
  const hadFocus = el.themeUndo.contains(document.activeElement);
  themeUndo = null;
  renderThemeUndo();
  if (hadFocus) el.themeImport.focus();
}

function renderThemeUndo() {
  el.themeUndo.hidden = !themeUndo;
  if (!themeUndo) return;
  const n = themeUndo.entries.length;
  el.themeUndoText.textContent = n === 1 ? `Deleted theme “${themeUndo.entries[0].theme.name}”.` : `${n} themes deleted.`;
}

function doThemeUndo() {
  if (!themeUndo) return;
  const { entries } = themeUndo;
  clearTimeout(themeUndo.timer);
  themeUndo = null;
  let list = Themes.customThemes;
  const back = [];
  let full = false;
  for (const entry of [...entries].reverse()) {
    const r = Themes.restoreCustomTheme(list, entry.theme, entry.index);
    if (r.error === 'full') full = true;
    if (r.error) continue;
    list = r.list;
    back.push(entry);
  }
  const savedList = keepCustomThemes(list);
  renderThemeUndo();
  // It was the theme in use, and nothing else was chosen since: use it again.
  const again = back.find((entry) => entry.wasActive);
  let savedChoice = true;
  if (again && theme.id === Themes.DEFAULT_THEME) {
    showTheme(again.theme.id);
    savedChoice = Themes.saveTheme(storage, theme.id);
  }
  const names = back.map((entry) => `“${entry.theme.name}”`).reverse().join(', ');
  setThemeStatus(!back.length
    ? (full ? `Couldn’t undo: you already have ${Themes.MAX_CUSTOM} imported themes.` : 'Nothing to undo: that theme is already back.')
    : `Undone: ${back.length === 1 ? `theme ${names} is` : `themes ${names} are`} back.${again && theme.id === again.theme.id ? ` Theme: ${theme.name}.` : ''}`
      + (full ? ` Not all fitted: ${Themes.MAX_CUSTOM} imported themes is the most.` : '')
      + (savedList && savedChoice ? '' : NOT_KEPT));
  (themeRadio(back[0]?.theme.id) ?? themeRadios().find((r) => r.checked) ?? el.themeButton).focus();
}

el.themeCustom.addEventListener('click', (e) => {
  const btn = e.target.closest('.theme-delete');
  if (btn) deleteTheme(btn.dataset.id);
});
el.themeUndoBtn.addEventListener('click', doThemeUndo);
el.themeUndo.addEventListener('pointerenter', pauseThemeUndo);
el.themeUndo.addEventListener('pointerleave', () => setTimeout(resumeThemeUndo, 0));
el.themeUndo.addEventListener('focusin', pauseThemeUndo);
el.themeUndo.addEventListener('focusout', () => setTimeout(resumeThemeUndo, 0));

// Ctrl+Z / ⌘Z, when a theme was the last thing deleted. The picker's radio
// buttons are inputs too, but nothing is typed into them.
document.addEventListener('keydown', (e) => {
  if (!themeUndo || e.key.toLowerCase() !== 'z' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
  if (e.defaultPrevented || (undo && lastDelete === 'tickets')) return;
  if (e.target.closest?.('input:not([type="radio"]), textarea, select, [contenteditable="true"]')) return;
  if (document.querySelector('dialog[open]')) return;
  e.preventDefault();
  doThemeUndo();
});

// Another window of this browser chose a theme, or imported, replaced or
// deleted one (key null: storage cleared). Take its list, then show the
// chosen theme: repainted only if its colours changed or it is gone. Nothing
// is written here, so nothing can bounce back, and render() isn't called,
// so a name being edited keeps its text and focus.
window.addEventListener('storage', (e) => {
  if (e.key !== Themes.THEME_KEY && e.key !== Themes.CUSTOM_KEY && e.key !== null) return;
  if (e.key !== Themes.THEME_KEY) {
    const fresh = Themes.loadCustomThemes(storage);
    const old = Themes.customThemes;
    if (fresh.length !== old.length || fresh.some((t, i) => !Themes.sameTheme(t, old[i]))) {
      Themes.setCustomThemes(fresh);
      renderCustomThemes();
    }
  }
  showTheme(Themes.loadTheme(storage).id);
});

renderCustomThemes();

// In the Chrome extension the page runs in the side panel; offer the big
// wheel in a tab. Tabs opened from here carry ?view=tab and skip the link.
if (location.protocol === 'chrome-extension:'
    && new URLSearchParams(location.search).get('view') !== 'tab') {
  $('open-tab').hidden = false;
}

// Load from browser sync, then keep the side panel, tabs and other
// computers in step through it.
if (syncArea) await startSync();
if (syncArea) {
  state = activeSection(ws);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && Object.keys(changes).some((k) => k.startsWith('s:') || k.startsWith('i:'))) {
      refreshFromSync();
    }
  });
}

// Keep two open tabs (or the side panel and a tab) in step.
window.addEventListener('storage', (e) => {
  if (e.key !== WORKSPACE_KEY || spinning) return;
  // Each window keeps showing its own section if it still exists.
  const fresh = selectSection(loadWorkspace(storage), ws.activeId);
  // In the extension the other window saved the sync base its copy matches;
  // take both, or its older copy would look like local deletions here.
  const base = syncArea ? loadSyncBase(storage) : null;
  const sameData = sameSyncItems(toSyncItems(ws), toSyncItems(fresh)) && fresh.activeId === ws.activeId;
  const sameBase = !base || (joined && sameSyncItems(synced, base));
  // The other window only changed which section it shows: nothing to do.
  if (sameData && sameBase) return;
  if (fresh.activeId !== ws.activeId) resetView();
  ws = fresh;
  state = activeSection(ws);
  if (base) {
    synced = base;
    joined = true;
  }
  if (!sameData) render();
  if (syncArea && !sameBase) refreshFromSync();
});

new ResizeObserver(resizeCanvas).observe(el.wheel);
document.fonts?.ready.then(() => drawWheel());
render();
