// Tests for logic.js. Runs in the browser (open tests.html) or from a shell
// with macOS JavaScriptCore:
//   /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests.js
import * as L from './logic.js';
import './themes.js'; // a plain script: puts the registry on globalThis.SpinwheelThemes

const Themes = globalThis.SpinwheelThemes;

const results = [];
function test(name, fn) {
  try {
    fn();
    results.push({ name, ok: true });
  } catch (e) {
    results.push({ name, ok: false, msg: e && e.message ? e.message : String(e) });
  }
}
const show = (v) => JSON.stringify(v);
function assertEqual(actual, expected, label = '') {
  if (show(actual) !== show(expected)) {
    throw new Error(`${label} expected ${show(expected)}, got ${show(actual)}`);
  }
}
function assert(cond, label) {
  if (!cond) throw new Error(label || 'assertion failed');
}
function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
  };
}
const names = (list) => list.map((p) => p.name);
const withProjects = (...ns) =>
  ns.reduce((s, n) => L.addProject(s, n).state, L.emptyState());

// ---- Task 1: state and storage ----

test('addProject trims and adds', () => {
  const r = L.addProject(L.emptyState(), '  Garden shed ');
  assertEqual(names(r.state.wheel), ['Garden shed']);
  assertEqual(r.error, null);
  assert(typeof r.state.wheel[0].id === 'string' && r.state.wheel[0].id.length > 0, 'id set');
});

test('addProject rejects empty', () => {
  const r = L.addProject(L.emptyState(), '   ');
  assertEqual(r.error, 'empty');
  assertEqual(r.state.wheel.length, 0);
});

test('addProject rejects case-insensitive duplicate', () => {
  const s = withProjects('Garden shed');
  const r = L.addProject(s, ' garden SHED ');
  assertEqual(r.error, 'duplicate');
  assertEqual(r.state.wheel.length, 1);
});

test('addProject truncates to 60', () => {
  const r = L.addProject(L.emptyState(), 'a'.repeat(80));
  assertEqual(r.state.wheel[0].name.length, 60);
});

test('removeProject removes by id', () => {
  const s = withProjects('A', 'B', 'C');
  const out = L.removeProject(s, s.wheel[1].id);
  assertEqual(names(out.wheel), ['A', 'C']);
});

test('confirmPick moves to front of pile', () => {
  let s = withProjects('A', 'B', 'C');
  s = L.confirmPick(s, s.wheel[0].id, 1000);
  s = L.confirmPick(s, s.wheel[1].id, 2000); // 'C'
  assertEqual(names(s.wheel), ['B']);
  assertEqual(names(s.pile), ['C', 'A']);
  assertEqual(s.pile.map((p) => [p.done, p.pickedAt]), [[false, 2000], [false, 1000]]);
});

test('toggleDone flips done', () => {
  let s = withProjects('A');
  s = L.confirmPick(s, s.wheel[0].id, 1);
  const id = s.pile[0].id;
  s = L.toggleDone(s, id);
  assertEqual(s.pile[0].done, true);
  s = L.toggleDone(s, id);
  assertEqual(s.pile[0].done, false);
});

test('returnToWheel moves pile item to end of wheel', () => {
  let s = withProjects('A', 'B');
  s = L.confirmPick(s, s.wheel[0].id, 1);
  s = L.returnToWheel(s, s.pile[0].id);
  assertEqual(names(s.wheel), ['B', 'A']);
  assertEqual(s.pile.length, 0);
  assertEqual(Object.keys(s.wheel[1]).sort(), ['id', 'name']);
});

test('functions do not mutate input', () => {
  const s = withProjects('A', 'B');
  const before = show(s);
  L.addProject(s, 'C');
  L.confirmPick(s, s.wheel[0].id, 1);
  L.removeProject(s, s.wheel[1].id);
  assertEqual(show(s), before);
});

test('loadState round-trips saveState', () => {
  const st = fakeStorage();
  let s = withProjects('A', 'B');
  s = L.confirmPick(s, s.wheel[0].id, 5);
  assertEqual(L.saveState(st, s), true);
  assert(L.STORAGE_KEY === 'spinwheel:v1', 'key');
  assert(typeof st.data['spinwheel:v1'] === 'string', 'stored under key');
  assertEqual(L.loadState(st), s);
});

test('loadState handles garbage', () => {
  for (const raw of ['not json', 'null', '{"wheel":5}', '[]']) {
    assertEqual(L.loadState(fakeStorage({ 'spinwheel:v1': raw })), L.emptyState(), raw);
  }
  const mixed = JSON.stringify({
    wheel: [{ name: 3 }, { id: 'x', name: 'Keep' }, null],
    pile: [{ id: 'y', name: 'P', done: 'yes', pickedAt: 1 }, { id: 'z', name: 'Q', done: true, pickedAt: 2 }],
  });
  const s = L.loadState(fakeStorage({ 'spinwheel:v1': mixed }));
  assertEqual(names(s.wheel), ['Keep']);
  assertEqual(names(s.pile), ['Q']);
  assertEqual(L.loadState(fakeStorage()), L.emptyState(), 'missing key');
});

test('loadState handles throwing storage', () => {
  const st = { getItem() { throw new Error('denied'); } };
  assertEqual(L.loadState(st), L.emptyState());
});

test('saveState returns false on throw', () => {
  const st = { setItem() { throw new Error('quota'); } };
  assertEqual(L.saveState(st, L.emptyState()), false);
});

// ---- Task 2: spin geometry and slice colours ----

const TAU = Math.PI * 2;
const fixed = (v) => () => v;

test('pickIndex stays in range', () => {
  assertEqual(L.pickIndex(5, fixed(0)), 0);
  assertEqual(L.pickIndex(5, fixed(0.999999)), 4);
  assertEqual(L.pickIndex(5, fixed(1)), 4, 'clamped');
  assertEqual(L.pickIndex(1, fixed(0.5)), 0);
});

test('targetRotation lands on requested slice', () => {
  for (const n of [1, 2, 3, 7, 12]) {
    for (let index = 0; index < n; index++) {
      for (const rv of [0, 0.5, 0.9999]) {
        for (const current of [0, 1.3, 40]) {
          const r = L.targetRotation(current, index, n, fixed(rv));
          const label = `n=${n} i=${index} rand=${rv} cur=${current}`;
          assertEqual(L.indexAtPointer(r, n), index, label);
          assert(r > current, `${label}: moves forward`);
          assert(r - current >= 5 * TAU - TAU, `${label}: at least ~5 turns`);
          assert(r - current <= 9 * TAU, `${label}: at most ~8 turns`);
        }
      }
    }
  }
});

test('targetRotation keeps off borders', () => {
  for (const n of [2, 5, 9]) {
    const w = TAU / n;
    for (const rv of [0, 0.25, 0.5, 0.75, 0.9999]) {
      const r = L.targetRotation(0.7, 1, n, fixed(rv));
      const under = (((-r) % TAU) + TAU) % TAU;
      const frac = under / w - 1; // position inside slice 1
      assert(frac >= 0.15 - 1e-9 && frac <= 0.85 + 1e-9, `n=${n} rand=${rv} frac=${frac}`);
    }
  }
});

test('sliceColors no adjacent repeats', () => {
  for (let n = 1; n <= 20; n++) {
    const c = L.sliceColors(n, 6);
    assertEqual(c.length, n, `length n=${n}`);
    for (let i = 0; i < n - 1; i++) assert(c[i] !== c[i + 1], `n=${n} i=${i} ${show(c)}`);
    if (n > 1) assert(c[n - 1] !== c[0], `wrap n=${n} ${show(c)}`);
    assert(c.every((x) => Number.isInteger(x) && x >= 0 && x < 6), `range n=${n}`);
  }
});

test('easeOutCubic endpoints', () => {
  assertEqual(L.easeOutCubic(0), 0);
  assertEqual(L.easeOutCubic(1), 1);
  assert(L.easeOutCubic(0.5) > 0.5, 'decelerates');
});

// ---- Import and export ----

const sample = () => {
  let s = withProjects('A', 'B', 'C');
  s = L.confirmPick(s, s.wheel[0].id, 1000);
  s = L.toggleDone(L.confirmPick(s, s.wheel[0].id, 2000), s.wheel[0].id);
  return s; // wheel [C], pile [B done, A]
};

test('exportState round-trips through parseBackup', () => {
  const s = sample();
  const text = L.exportState(s, Date.UTC(2026, 10, 22, 9));
  const data = JSON.parse(text);
  assertEqual([data.app, data.version, data.exportedAt], ['project-spinwheel', 1, '2026-11-22T09:00:00.000Z']);
  assertEqual(L.parseBackup(text), s);
});

test('exportFileName uses the local date', () => {
  assertEqual(L.exportFileName(new Date(2026, 0, 5, 23, 59)), 'spinwheel-2026-01-05.json');
});

test('parseBackup rejects non-backups', () => {
  for (const raw of ['', 'not json', 'null', '5', '"x"', '[]', '{}', '{"wheel":5}', 'A\nB']) {
    assertEqual(L.parseBackup(raw), null, raw);
  }
});

test('parseBackup accepts a raw saved state and a BOM', () => {
  const s = sample();
  assertEqual(L.parseBackup('﻿' + JSON.stringify(s)), s);
  assertEqual(L.parseBackup('{"pile":[]}'), L.emptyState(), 'pile only');
});

test('parseBackup cleans items', () => {
  const s = L.parseBackup(JSON.stringify({
    wheel: [
      { id: 'a', name: '  Shed  ', extra: 1 }, { id: 'b', name: 'shed' }, { id: 'c', name: '   ' },
      { id: 'a', name: 'Repeat id' }, { id: 'd', name: 'x'.repeat(80) }, { name: 'No id' },
    ],
    pile: [
      { id: 'a', name: 'Same id as wheel', done: false, pickedAt: 1 },
      { id: 'e', name: 'Far future', done: false, pickedAt: 1e20 },
      { id: 'f', name: 'Ok', done: true, pickedAt: 5 },
    ],
  }));
  assertEqual(s.wheel, [{ id: 'a', name: 'Shed' }, { id: 'd', name: 'x'.repeat(60) }]);
  assertEqual(s.pile, [{ id: 'f', name: 'Ok', done: true, pickedAt: 5 }]);
});

test('loadState drops pile items with out-of-range dates', () => {
  const raw = JSON.stringify({ wheel: [], pile: [{ id: 'y', name: 'P', done: false, pickedAt: 1e20 }] });
  assertEqual(L.loadState(fakeStorage({ 'spinwheel:v1': raw })), L.emptyState());
});

test('mergeBackup adds new items and skips known ones', () => {
  const current = {
    wheel: [{ id: 'w1', name: 'Shed' }],
    pile: [{ id: 'p1', name: 'Old', done: false, pickedAt: 100 }],
  };
  const incoming = {
    wheel: [{ id: 'w1', name: 'Shed renamed' }, { id: 'w2', name: 'SHED' }, { id: 'w3', name: 'Bike' }],
    pile: [
      { id: 'p1', name: 'Old', done: true, pickedAt: 100 },
      { id: 'p2', name: 'Newer', done: true, pickedAt: 300 },
      { id: 'p3', name: 'Oldest', done: false, pickedAt: 50 },
    ],
  };
  const before = show(current);
  const { state, added } = L.mergeBackup(current, incoming);
  assertEqual(names(state.wheel), ['Shed', 'Bike']);
  assertEqual(names(state.pile), ['Newer', 'Old', 'Oldest']);
  assertEqual(state.pile[1].done, false, 'keeps current copy');
  assertEqual(added, 3);
  assertEqual(show(current), before, 'no mutation');
});

test('mergeBackup into empty state is the backup', () => {
  const s = sample();
  assertEqual(L.mergeBackup(L.emptyState(), s), { state: s, added: 3, over: [], skipped: { wheel: [], pile: [] } });
});

test('parseNameList plain text: one per line', () => {
  assertEqual(
    L.parseNameList('﻿Fix bike, oil chain\r\n\n  Learn Rust  \rName\n'),
    ['Fix bike, oil chain', 'Learn Rust', 'Name'],
  );
  assertEqual(L.parseNameList(''), []);
});

test('parseNameList CSV: first column, quotes, delimiters, header', () => {
  const csv = [
    'Project,Priority',
    'Shed,high',
    '"Bike, oil chain",low',
    '"Say ""hi""";x',
    'Tabbed\tcol',
    'Semi;colon',
    ',empty first',
    '',
  ].join('\n');
  assertEqual(
    L.parseNameList(csv, { csv: true }),
    ['Shed', 'Bike, oil chain', 'Say "hi"', 'Tabbed', 'Semi'],
  );
  assertEqual(L.parseNameList('Shed\nBike', { csv: true }), ['Shed', 'Bike'], 'no header');
  assertEqual(L.parseNameList('Projekt;Prio\nShed;1', { csv: true }), ['Shed'], 'German header');
});

test('addNames applies addProject rules', () => {
  const s = withProjects('Shed');
  const r = L.addNames(s, ['Bike', 'shed', 'bike', 'x'.repeat(70)]);
  assertEqual(names(r.state.wheel), ['Shed', 'Bike', 'x'.repeat(60)]);
  assertEqual([r.added, r.skipped], [2, 2]);
});

// ---- Swipe deck ----

const seq = (...vals) => { let i = 0; return () => vals[i++ % vals.length]; };

test('shuffle keeps every item and leaves the input alone', () => {
  const input = ['a', 'b', 'c', 'd'];
  const out = L.shuffle(input, Math.random);
  assertEqual([...out].sort(), input);
  assertEqual(input, ['a', 'b', 'c', 'd'], 'input untouched');
  assertEqual(L.shuffle(input, () => 0.999999), input, 'rand near 1 is identity');
});

test('drawCard deals each project once per round, then reshuffles', () => {
  const s = withProjects('A', 'B', 'C');
  const ids = s.wheel.map((p) => p.id);
  let deck = [];
  let last = null;
  const seen = [];
  for (let i = 0; i < 3; i++) {
    const r = L.drawCard(deck, s.wheel, Math.random, last);
    seen.push(r.id);
    deck = r.deck;
    last = r.id;
  }
  assertEqual([...seen].sort(), [...ids].sort(), 'one round covers the wheel');
  const next = L.drawCard(deck, s.wheel, Math.random, last);
  assert(ids.includes(next.id), 'new round deals again');
  assertEqual(next.deck.length, 2);
});

test('drawCard never repeats the last card first after a reshuffle', () => {
  const s = withProjects('A', 'B');
  const [a, b] = s.wheel.map((p) => p.id);
  for (const r of [0, 0.5, 0.99]) {
    assertEqual(L.drawCard([], s.wheel, seq(r), a).id, b, `rand ${r}`);
  }
});

test('drawCard skips removed projects and handles an empty or single wheel', () => {
  const s = withProjects('A', 'B', 'C');
  const [a, b, c] = s.wheel.map((p) => p.id);
  const smaller = L.removeProject(s, b);
  assertEqual(L.drawCard([b, c], smaller.wheel, Math.random, a), { id: c, deck: [] });
  assertEqual(L.drawCard([a], [], Math.random, a), { id: null, deck: [] });
  const one = withProjects('Solo');
  const solo = one.wheel[0].id;
  assertEqual(L.drawCard([], one.wheel, Math.random, solo).id, solo, 'only card comes back');
});

// ---- Sections ----

const sectionNames = (ws) => ws.sections.map((s) => s.name);
const wsWith = (...ns) => ns.reduce((ws, n) => L.addSection(ws, n).ws, L.emptyWorkspace());

test('emptyWorkspace has one active, empty section', () => {
  const ws = L.emptyWorkspace();
  assertEqual(sectionNames(ws), ['My projects']);
  assertEqual(L.activeSection(ws).id, ws.activeId);
  assert(L.isBlankWorkspace(ws), 'blank');
});

test('addSection adds, switches to it, and rejects empty or duplicate names', () => {
  const ws = wsWith('  Work ');
  assertEqual(sectionNames(ws), ['My projects', 'Work']);
  assertEqual(L.activeSection(ws).name, 'Work');
  assertEqual(L.addSection(ws, '  ').error, 'empty');
  assertEqual(L.addSection(ws, 'WORK').error, 'duplicate');
});

test('renameSection keeps its own name allowed, rejects others', () => {
  const ws = wsWith('Work');
  const work = ws.sections[1].id;
  assertEqual(L.renameSection(ws, work, 'work').error, null, 'own name, new case');
  assertEqual(L.renameSection(ws, work, 'my PROJECTS').error, 'duplicate');
  assertEqual(sectionNames(L.renameSection(ws, work, 'Job').ws), ['My projects', 'Job']);
});

test('removeSection picks a neighbour and keeps the last one', () => {
  const ws = wsWith('B', 'C');
  const [a, b, c] = ws.sections.map((s) => s.id);
  assertEqual(L.removeSection(L.selectSection(ws, b), b).activeId, c, 'next');
  assertEqual(L.removeSection(ws, c).activeId, b, 'previous at the end');
  assertEqual(L.removeSection(ws, a).activeId, c, 'inactive removed, active stays');
  const one = L.emptyWorkspace();
  assertEqual(L.removeSection(one, one.activeId), one, 'last stays');
});

test('updateSection changes only that section', () => {
  const ws = wsWith('Work');
  const [home, work] = ws.sections.map((s) => s.id);
  const next = L.updateSection(ws, work, withProjects('Report'));
  assertEqual(names(next.sections[1].wheel), ['Report']);
  assertEqual(next.sections[0].wheel, [], 'other untouched');
  assertEqual(next.sections[0].id, home);
  assertEqual(ws.sections[1].wheel, [], 'no mutation');
});

test('loadWorkspace moves an older save into the first section', () => {
  const old = sample();
  const ws = L.loadWorkspace(fakeStorage({ 'spinwheel:v1': JSON.stringify(old) }));
  assertEqual(sectionNames(ws), ['My projects']);
  assertEqual(L.activeSection(ws).wheel, old.wheel);
  assertEqual(L.activeSection(ws).pile, old.pile);
});

test('loadWorkspace round-trips saveWorkspace and survives garbage', () => {
  const store = fakeStorage();
  let ws = wsWith('Work');
  ws = L.updateSection(ws, ws.activeId, sample());
  assert(L.saveWorkspace(store, ws), 'saved');
  assertEqual(L.loadWorkspace(store), ws);
  for (const raw of ['nope', '{}', '{"sections":[]}', '{"sections":[{"id":"x","name":" "}]}']) {
    assert(L.isBlankWorkspace(L.loadWorkspace(fakeStorage({ 'spinwheel:v2': raw }))), raw);
  }
});

test('sections sharing item ids survive save and load', () => {
  // Importing one pre-sections backup into two sections gives both the same ids.
  const backup = sample();
  let ws = wsWith('Work');
  const [home, work] = ws.sections.map((s) => s.id);
  ws = L.updateSection(ws, home, backup);
  ws = L.updateSection(ws, work, L.mergeBackup(L.emptyState(), backup).state);
  const store = fakeStorage();
  L.saveWorkspace(store, ws);
  const back = L.loadWorkspace(store);
  assertEqual(back, ws);
  assertEqual(L.parseAnyBackup(L.exportWorkspace(ws, 0)).ws, ws, 'through a backup too');
});

test('exportWorkspace round-trips through parseAnyBackup', () => {
  let ws = wsWith('Work');
  ws = L.updateSection(ws, ws.activeId, sample());
  const text = L.exportWorkspace(ws, Date.UTC(2026, 10, 27, 9));
  const data = JSON.parse(text);
  assertEqual([data.app, data.version], ['project-spinwheel', 2]);
  assertEqual(L.parseAnyBackup(text), { kind: 'sections', ws });
});

test('parseAnyBackup reads older backups as a single section', () => {
  const s = sample();
  assertEqual(L.parseAnyBackup(L.exportState(s, 0)), { kind: 'single', state: s });
  for (const raw of ['', 'x', '{}', '{"sections":[]}', '{"sections":5}']) {
    assertEqual(L.parseAnyBackup(raw), null, raw);
  }
});

test('parseAnyBackup cleans sections', () => {
  const r = L.parseAnyBackup(JSON.stringify({
    activeId: 'gone',
    sections: [
      { id: 's1', name: ' Work ', wheel: [{ id: 'a', name: 'A' }] },
      { id: 's1', name: 'Same id' },
      { id: 's2', name: 'work', wheel: [{ id: 'a', name: 'Same item id' }, { id: 'b', name: 'B' }, { id: 'b', name: 'Repeat' }] },
      { id: 's3', name: '' },
      { name: 'No id' },
      'junk',
    ],
  }));
  assertEqual(sectionNames(r.ws), ['Work', 'work 2']);
  assertEqual(r.ws.activeId, 's1');
  assertEqual(names(r.ws.sections[1].wheel), ['Same item id', 'B'], 'item ids unique within a section only');
  assertEqual(r.ws.sections[1].pile, []);
});

test('mergeWorkspace joins by id or name and adds the rest', () => {
  let ws = wsWith('Work');
  const [home, work] = ws.sections.map((s) => s.id);
  ws = L.updateSection(ws, work, withProjects('Report'));
  ws = L.selectSection(ws, home);
  const incoming = {
    activeId: 'x',
    sections: [
      { id: home, name: 'Renamed home', wheel: [{ id: 'h1', name: 'Shed' }], pile: [] },
      { id: 'other', name: 'WORK', wheel: [{ id: 'w1', name: 'report' }, { id: 'w2', name: 'Slides' }], pile: [] },
      { id: 'new', name: 'Garden', wheel: [{ id: 'g1', name: 'Roses' }], pile: [] },
    ],
  };
  const r = L.mergeWorkspace(ws, incoming);
  assertEqual(sectionNames(r.ws), ['My projects', 'Work', 'Garden']);
  assertEqual(names(r.ws.sections[0].wheel), ['Shed']);
  assertEqual(names(r.ws.sections[1].wheel), ['Report', 'Slides']);
  assertEqual([r.added, r.addedSections], [3, 1]);
  assertEqual(r.ws.activeId, home, 'active unchanged');
});

// ---- Editing names ----

test('renameItem fixes a wheel name in place', () => {
  const s = withProjects('Garden shde', 'Bike');
  const id = s.wheel[0].id;
  const r = L.renameItem(s, id, '  Garden shed ');
  assertEqual(r.error, null);
  assertEqual(names(r.state.wheel), ['Garden shed', 'Bike']);
  assertEqual(r.state.wheel[0].id, id, 'id kept');
  assertEqual(names(s.wheel), ['Garden shde', 'Bike'], 'input not mutated');
});

test('renameItem fixes a ticket and keeps done and pickedAt', () => {
  let s = withProjects('Reprot');
  const id = s.wheel[0].id;
  s = L.toggleDone(L.confirmPick(s, id, 1000), id);
  const r = L.renameItem(s, id, 'Report');
  assertEqual(r.error, null);
  assertEqual(r.state.pile, [{ id, name: 'Report', done: true, pickedAt: 1000 }]);
});

test('renameItem rejects empty and missing, keeps state', () => {
  const s = withProjects('Bike');
  assertEqual(L.renameItem(s, s.wheel[0].id, '   ').error, 'empty');
  assertEqual(L.renameItem(s, 'nope', 'Car').error, 'missing');
  assert(L.renameItem(s, 'nope', 'Car').state === s, 'same state');
});

test('renameItem rejects a duplicate wheel name but allows a case change', () => {
  const s = withProjects('Bike', 'Shed');
  const shed = s.wheel[1].id;
  assertEqual(L.renameItem(s, shed, ' BIKE ').error, 'duplicate');
  const r = L.renameItem(s, shed, 'shed');
  assertEqual(r.error, null);
  assertEqual(names(r.state.wheel), ['Bike', 'shed']);
});

test('renameItem returns the same state when nothing changes', () => {
  const s = withProjects('Bike');
  const r = L.renameItem(s, s.wheel[0].id, ' Bike ');
  assert(r.state === s && r.error === null, 'unchanged');
});

test('renameItem truncates to 60 like adding', () => {
  const s = withProjects('Bike');
  const r = L.renameItem(s, s.wheel[0].id, 'b'.repeat(80));
  assertEqual(r.state.wheel[0].name.length, 60);
});

// ---- Cap: 32 per list ----

const many = (n, prefix = 'P') => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);
const fullWheel = (n = L.MAX_ITEMS) => withProjects(...many(n));
const tickets = (n, prefix = 'T') => many(n, prefix)
  .map((name, i) => ({ id: `${prefix}-${i}`, name, done: false, pickedAt: 1000 + i }));

test('MAX_ITEMS is 32', () => {
  assertEqual(L.MAX_ITEMS, 32);
});

test('addProject refuses a 33rd project with error full', () => {
  const s = fullWheel();
  assertEqual(s.wheel.length, 32);
  const r = L.addProject(s, 'One more');
  assertEqual(r.error, 'full');
  assert(r.state === s, 'state unchanged');
});

test('addProject still reports duplicate before full', () => {
  assertEqual(L.addProject(fullWheel(), 'p1').error, 'duplicate');
});

test('older data over the cap is kept but blocks adding', () => {
  const over = { wheel: many(40).map((name, i) => ({ id: `w${i}`, name })), pile: [] };
  const r = L.addProject(over, 'New');
  assertEqual(r.error, 'full');
  assertEqual(r.state.wheel.length, 40);
  const storage = fakeStorage({ [L.WORKSPACE_KEY]: JSON.stringify({
    sections: [{ id: 's', name: 'Old', ...over }], activeId: 's' }) });
  assertEqual(L.loadWorkspace(storage).sections[0].wheel.length, 40, 'loading keeps all 40');
});

test('confirmPick does nothing when the pile is full', () => {
  const s = { wheel: [{ id: 'a', name: 'A' }], pile: tickets(32) };
  assert(L.confirmPick(s, 'a', 5) === s);
  const ok = { wheel: s.wheel, pile: tickets(31) };
  assertEqual(L.confirmPick(ok, 'a', 5).pile.length, 32);
});

test('returnToWheel does nothing when the wheel is full', () => {
  const s = { ...fullWheel(), pile: tickets(1) };
  assert(L.returnToWheel(s, 'T-0') === s);
  const ok = { ...fullWheel(31), pile: tickets(1) };
  assertEqual(L.returnToWheel(ok, 'T-0').wheel.length, 32);
});

test('addNames counts names that did not fit as full, not skipped', () => {
  const r = L.addNames(fullWheel(30), ['A', 'B', 'C', 'p1', 'D']);
  assertEqual(r.added, 2);
  assertEqual(r.full, 2);
  assertEqual(r.skipped, 1);
  assertEqual(r.state.wheel.length, 32);
});

test('listsOverCap names only lists that grow past the cap', () => {
  const at = (w, p) => ({ wheel: Array(w).fill(0), pile: Array(p).fill(0) });
  assertEqual(L.listsOverCap(at(32, 32), at(32, 32)), []);
  assertEqual(L.listsOverCap(at(30, 0), at(33, 0)), ['wheel']);
  assertEqual(L.listsOverCap(at(0, 31), at(0, 34)), ['pile']);
  assertEqual(L.listsOverCap(at(40, 0), at(40, 0)), [], 'old data that did not grow is fine');
  assertEqual(L.listsOverCap(at(40, 0), at(39, 0)), []);
  assertEqual(L.listsOverCap(undefined, at(33, 33)), ['wheel', 'pile'], 'a new section');
});

test('mergeBackup reports which lists the merge would push over', () => {
  const mine = { ...fullWheel(30), pile: tickets(30) };
  const inc = { wheel: many(3, 'X').map((name, i) => ({ id: `x${i}`, name })), pile: tickets(2, 'U') };
  const r = L.mergeBackup(mine, inc);
  assertEqual(r.over, ['wheel']);
  assertEqual(r.state.wheel.length, 33, 'nothing dropped from the result');
  assertEqual(L.mergeBackup(mine, { wheel: [], pile: tickets(2, 'U') }).over, []);
});

test('mergeWorkspace lists every section and list over the cap', () => {
  const a = { id: 'a', name: 'Work', ...fullWheel(31), pile: [] };
  const b = { id: 'b', name: 'Home', wheel: [], pile: tickets(32) };
  const ws = { sections: [a, b], activeId: 'a' };
  const incoming = { sections: [
    { id: 'a2', name: 'work', wheel: many(2, 'N').map((name, i) => ({ id: `n${i}`, name })), pile: [] },
    { id: 'b', name: 'Home', wheel: [], pile: tickets(1, 'V') },
    { id: 'c', name: 'Big', wheel: many(33, 'B').map((name, i) => ({ id: `b${i}`, name })), pile: [] },
    { id: 'd', name: 'Small', wheel: [{ id: 'q', name: 'Q' }], pile: [] },
  ] };
  const r = L.mergeWorkspace(ws, incoming);
  assertEqual(r.over, [
    { id: 'a', name: 'Work', list: 'wheel', count: 33 },
    { id: 'b', name: 'Home', list: 'pile', count: 33 },
    { id: 'c', name: 'Big', list: 'wheel', count: 33 },
  ]);
  assertEqual(L.mergeWorkspace(ws, { sections: [incoming.sections[3]] }).over, []);
});

test('the cap does not lose items in parsed backups over the limit', () => {
  const text = JSON.stringify({ version: 2, sections: [
    { id: 's', name: 'Old', wheel: many(40).map((name, i) => ({ id: `w${i}`, name })), pile: tickets(35) },
  ] });
  const parsed = L.parseAnyBackup(text);
  assertEqual(parsed.ws.sections[0].wheel.length, 40);
  assertEqual(parsed.ws.sections[0].pile.length, 35);
});

// ---- Browser sync ----

const syncWs = () => ({
  sections: [
    { id: 'a', name: 'Work', wheel: [{ id: 'w1', name: 'Slides' }, { id: 'w2', name: 'Report' }],
      pile: [{ id: 'p1', name: 'Mail', done: true, pickedAt: 2000 }, { id: 'p2', name: 'Plan', done: false, pickedAt: 1000 }] },
    { id: 'b', name: 'Home', wheel: [{ id: 'w1', name: 'Garden' }], pile: [] },
  ],
  activeId: 'b',
});

test('toSyncItems makes one entry per section and project', () => {
  const items = L.toSyncItems(syncWs());
  assertEqual(Object.keys(items).sort(), ['i:a:p1', 'i:a:p2', 'i:a:w1', 'i:a:w2', 'i:b:w1', 's:a', 's:b']);
  assertEqual(items['s:b'], { n: 'Home', o: 1 });
  assertEqual(items['i:a:w2'], { n: 'Report', o: 1 });
  assertEqual(items['i:a:p1'], { n: 'Mail', d: 1, t: 2000 });
});

test('fromSyncItems round-trips and keeps the given active section', () => {
  const ws = syncWs();
  assertEqual(L.fromSyncItems(L.toSyncItems(ws), 'b'), ws);
  assertEqual(L.fromSyncItems(L.toSyncItems(ws), 'gone').activeId, 'a');
  assertEqual(L.fromSyncItems({}), null);
});

test('sync keys encode ids, so a colon in an id cannot collide', () => {
  const ws = { sections: [{ id: 'x:y', name: 'A', wheel: [{ id: 'z', name: 'P' }], pile: [] },
    { id: 'x', name: 'B', wheel: [{ id: 'y:z', name: 'Q' }], pile: [] }], activeId: 'x' };
  const items = L.toSyncItems(ws);
  assertEqual(Object.keys(items).length, 4);
  assertEqual(L.fromSyncItems(items, 'x'), ws);
});

test('toSyncItems keeps order numbers, so removing or appending rewrites one entry', () => {
  const ws = syncWs();
  const before = L.toSyncItems(ws);
  const removed = L.updateSection(ws, 'a', L.removeProject(ws.sections[0], 'w1'));
  assertEqual(L.syncChanges(before, L.toSyncItems(removed, before)), { set: {}, remove: ['i:a:w1'] });
  const added = L.addProject(ws.sections[0], 'New').state;
  const ch = L.syncChanges(before, L.toSyncItems(L.updateSection(ws, 'a', added), before));
  assertEqual(Object.values(ch.set).map((v) => v.n), ['New']);
  assertEqual(Object.values(ch.set)[0].o, 2);
});

test('picking or ticking rewrites only that project', () => {
  const ws = syncWs();
  const before = L.toSyncItems(ws);
  const picked = L.updateSection(ws, 'a', L.confirmPick(ws.sections[0], 'w1', 3000));
  assertEqual(L.syncChanges(before, L.toSyncItems(picked, before)),
    { set: { 'i:a:w1': { n: 'Slides', d: 0, t: 3000 } }, remove: [] });
  const ticked = L.updateSection(ws, 'a', L.toggleDone(ws.sections[0], 'p2'));
  assertEqual(Object.keys(L.syncChanges(before, L.toSyncItems(ticked, before)).set), ['i:a:p2']);
});

test('syncChanges compares fields, not key order', () => {
  const a = { 'i:a:p': { n: 'X', d: 0, t: 5 } };
  const b = { 'i:a:p': { t: 5, d: 0, n: 'X' } };
  assertEqual(L.syncChanges(a, b), { set: {}, remove: [] });
  assert(L.sameSyncItems(a, b));
});

test('fromSyncItems orders tickets newest first and wheel ties by id', () => {
  const items = { 's:a': { n: 'A', o: 0 }, 'i:a:z': { n: 'Z', o: 3 }, 'i:a:y': { n: 'Y', o: 3 },
    'i:a:old': { n: 'Old', d: 0, t: 1 }, 'i:a:new': { n: 'New', d: 1, t: 9 } };
  const s = L.fromSyncItems(items).sections[0];
  assertEqual(names(s.wheel), ['Y', 'Z']);
  assertEqual(names(s.pile), ['New', 'Old']);
});

test('projects whose section was deleted come back in a Restored section', () => {
  const items = { 's:a': { n: 'Work', o: 0 }, 'i:a:x': { n: 'X', o: 0 }, 'i:gone:y': { n: 'Y', d: 0, t: 1 } };
  const ws = L.fromSyncItems(items);
  assertEqual(ws.sections.map((s) => s.name), ['Work', L.RESTORED_SECTION_NAME]);
  assertEqual(names(ws.sections[1].pile), ['Y']);
});

test('fromSyncItems ignores foreign and broken entries', () => {
  const ws = L.fromSyncItems({ other: { n: 1 }, 's:a': { n: 'A', o: 0 }, 'i:a:x': 'nope',
    'i:a:b:c': { n: 'Bad', o: 0 }, 'i:a:%E0%A4%A': { n: 'Bad', o: 1 }, 'i:a:ok': { n: 'Ok', o: 2 } });
  assertEqual(names(ws.sections[0].wheel), ['Ok']);
});

test('rebaseSync: remote changes apply, local changes win, both merge', () => {
  const base = L.toSyncItems(syncWs());
  const mine = { ...base, 'i:a:w1': { n: 'Slides v2', o: 0 } };       // renamed here
  const theirs = { ...base, 'i:a:w2': { n: 'Report', d: 0, t: 9 } };   // picked there
  delete theirs['i:b:w1'];                                             // removed there
  const merged = L.rebaseSync(mine, base, theirs);
  assertEqual(merged['i:a:w1'].n, 'Slides v2');
  assertEqual(merged['i:a:w2'].t, 9);
  assert(!('i:b:w1' in merged), 'remote removal applies');
});

test('rebaseSync: same project changed on both, this computer wins locally', () => {
  const base = { 'i:a:x': { n: 'X', o: 0 } };
  const merged = L.rebaseSync({ 'i:a:x': { n: 'Mine', o: 0 } }, base, { 'i:a:x': { n: 'Theirs', o: 0 } });
  assertEqual(merged['i:a:x'].n, 'Mine');
});

test('rebaseSync: section deleted there, project edited here, comes back restored', () => {
  const base = L.toSyncItems(syncWs());
  const mine = { ...base, 'i:b:w1': { n: 'Garden 2', o: 0 } };
  const theirs = { ...base };
  delete theirs['s:b'];
  delete theirs['i:b:w1'];
  const ws = L.fromSyncItems(L.rebaseSync(mine, base, theirs), 'a');
  assertEqual(ws.sections.map((s) => s.name), ['Work', L.RESTORED_SECTION_NAME]);
  assertEqual(names(ws.sections[1].wheel), ['Garden 2']);
});

test('rebaseSync: concurrent section renames, the later write is what sync holds', () => {
  const base = L.toSyncItems(syncWs());
  const merged = L.rebaseSync(base, base, { ...base, 's:a': { n: 'Job', o: 0 } });
  assertEqual(L.fromSyncItems(merged).sections[0].name, 'Job');
});

test('joinSync first time: blank local takes sync, otherwise merges like Import', () => {
  const remote = L.toSyncItems(syncWs());
  assertEqual(L.joinSync(L.emptyWorkspace(), remote, null).sections.map((s) => s.name), ['Work', 'Home']);
  const local = { sections: [{ id: 'l', name: 'work', wheel: [{ id: 'q', name: 'Local' }], pile: [] },
    { id: 'm', name: 'Side', wheel: [], pile: [] }], activeId: 'l' };
  const joined = L.joinSync(local, remote, null);
  assertEqual(joined.sections.map((s) => s.name), ['Work', 'Home', 'Side']);
  assertEqual(names(joined.sections[0].wheel), ['Slides', 'Report', 'Local']);
  assertEqual(L.joinSync(local, {}, null), local, 'empty sync keeps local');
});

test('joinSync later: unsynced local changes survive, remote changes apply', () => {
  const ws = syncWs();
  const base = L.toSyncItems(ws);
  const local = L.updateSection(ws, 'b', L.addProject(ws.sections[1], 'Offline idea').state);
  const remote = { ...base, 's:a': { n: 'Job', o: 0 } };
  const joined = L.joinSync(local, remote, base);
  assertEqual(joined.sections[0].name, 'Job');
  assertEqual(names(joined.sections[1].wheel), ['Garden', 'Offline idea']);
  assertEqual(joined.activeId, 'b');
});

test('joinSync keeps over-limit lists instead of dropping', () => {
  const remote = L.toSyncItems({ sections: [{ id: 'a', name: 'Work', ...fullWheel(), pile: [] }], activeId: 'a' });
  const local = { sections: [{ id: 'l', name: 'Work', wheel: [{ id: 'q', name: 'Extra' }], pile: [] }], activeId: 'l' };
  assertEqual(L.joinSync(local, remote, null).sections[0].wheel.length, 33);
});

const longName = (ch) => ch.repeat(L.MAX_NAME_LENGTH);
const fullSection = (id, ch) => ({
  id, name: longName(ch),
  wheel: Array.from({ length: 32 }, (_, i) => ({ id: crypto.randomUUID(), name: (i + longName(ch)).slice(0, 60) })),
  pile: Array.from({ length: 32 }, (_, i) => ({ id: crypto.randomUUID(), name: (i + longName(ch)).slice(0, 60), done: true, pickedAt: 1764000000000 + i })),
});

test('sync quota: a full section fits; 7 full sections fit, 8 do not (512 entries)', () => {
  const ws = (n, ch = 'x') => ({ sections: Array.from({ length: n }, () => fullSection(crypto.randomUUID(), ch)), activeId: null });
  const seven = L.syncUsage(L.toSyncItems(ws(7)));
  assertEqual(seven.keys, 7 * 65);
  assert(seven.bytes < L.SYNC_QUOTA_BYTES, `7 full sections: ${seven.bytes} bytes`);
  assertEqual(L.syncProblem(L.toSyncItems(ws(7))), null);
  assertEqual(L.syncProblem(L.toSyncItems(ws(8))), 'keys');
});

test('sync quota: worst-case names stay under 8 KB per entry; bytes run out first', () => {
  const items = L.toSyncItems({ sections: [fullSection('s', '<'), fullSection('t', '😀')], activeId: 's' });
  const u = L.syncUsage(items);
  assert(u.biggest < 600, `biggest entry ${u.biggest}`);
  const many = { sections: Array.from({ length: 7 }, () => fullSection(crypto.randomUUID(), '<')), activeId: null };
  assertEqual(L.syncProblem(L.toSyncItems(many)), 'bytes');
});

test('sync base is saved with the workspace, and bad data loads as null', () => {
  const storage = fakeStorage();
  assertEqual(L.loadSyncBase(storage), null);
  const ws = syncWs();
  const items = L.toSyncItems(ws);
  assert(L.saveWorkspace(storage, ws, items));
  assertEqual(L.loadSyncBase(storage), items);
  assertEqual(L.loadWorkspace(storage), ws, 'the workspace loads as before');
  L.saveWorkspace(storage, ws);
  assertEqual(L.loadSyncBase(storage), null, 'saving without a base drops it');
  assertEqual(L.loadSyncBase(fakeStorage({ [L.WORKSPACE_KEY]: JSON.stringify({ ...ws, syncBase: [1] }) })), null);
  assertEqual(L.loadSyncBase(fakeStorage({ [L.WORKSPACE_KEY]: '{bad' })), null);
});

test('exportWorkspace never includes the sync base', () => {
  const storage = fakeStorage();
  L.saveWorkspace(storage, syncWs(), L.toSyncItems(syncWs()));
  assert(!L.exportWorkspace(L.loadWorkspace(storage), 0).includes('syncBase'));
});

// ---- Section cap and import plans ----

const sec = (id, name, w = 0, p = 0, prefix = id) => ({
  id, name,
  wheel: Array.from({ length: w }, (_, i) => ({ id: `${prefix}w${i}`, name: `${prefix} wheel ${i}` })),
  pile: Array.from({ length: p }, (_, i) => ({ id: `${prefix}p${i}`, name: `${prefix} ticket ${i}`, done: false, pickedAt: 1000 - i })),
});
const wsOf = (...sections) => ({ sections, activeId: sections[0].id });

test('MAX_SECTIONS is 7 and fits browser sync (7 × 65 ≤ 512 < 8 × 65)', () => {
  assertEqual(L.MAX_SECTIONS, 7);
  assert(L.MAX_SECTIONS * (1 + 2 * L.MAX_ITEMS) <= L.SYNC_MAX_KEYS);
  assert((L.MAX_SECTIONS + 1) * (1 + 2 * L.MAX_ITEMS) > L.SYNC_MAX_KEYS);
});

test('addSection refuses an 8th section with error full', () => {
  let ws = L.emptyWorkspace();
  for (let i = 2; i <= 7; i++) ws = L.addSection(ws, `S${i}`).ws;
  assertEqual(ws.sections.length, 7);
  assert(L.sectionsFull(ws));
  const r = L.addSection(ws, 'Eighth');
  assertEqual(r.error, 'full');
  assert(r.ws === ws);
});

test('older data with more than 7 sections loads in full but blocks adding', () => {
  const nine = wsOf(...Array.from({ length: 9 }, (_, i) => sec(`s${i}`, `S${i}`, 1)));
  const storage = fakeStorage({ [L.WORKSPACE_KEY]: JSON.stringify(nine) });
  const loaded = L.loadWorkspace(storage);
  assertEqual(loaded.sections.length, 9);
  assertEqual(L.addSection(loaded, 'Ten').error, 'full');
  assertEqual(L.removeSection(loaded, 's0').sections.length, 8, 'deleting still works');
});

test('defaultImportPlan merges by id, then by name, else new', () => {
  const ws = wsOf(sec('a', 'Work'), sec('b', 'Home'));
  const incoming = wsOf(sec('a', 'Job'), sec('x', 'HOME'), sec('y', 'Garden'));
  assertEqual(L.defaultImportPlan(ws, incoming), [
    { id: 'a', action: 'merge', target: 'a' },
    { id: 'x', action: 'merge', target: 'b' },
    { id: 'y', action: 'new', target: null },
  ]);
});

test('checkImportPlan counts sections and spots problems', () => {
  const ws = wsOf(...Array.from({ length: 6 }, (_, i) => sec(`s${i}`, `S${i}`)));
  const plan = (...actions) => actions.map((a, i) => ({ id: `in${i}`, action: a[0], target: a[1] ?? null }));
  assertEqual(L.checkImportPlan(ws, plan(['new'])), { count: 7, added: 1, error: null });
  assertEqual(L.checkImportPlan(ws, plan(['new'], ['new'])), { count: 8, added: 2, error: 'sections' });
  assertEqual(L.checkImportPlan(ws, plan(['new'], ['skip'])).error, null);
  assertEqual(L.checkImportPlan(ws, plan(['replace', 's1'], ['replace', 's1'])).error, 'replace-twice');
  assertEqual(L.checkImportPlan(ws, plan(['merge', 'nope'])).error, 'target');
  assertEqual(L.checkImportPlan(ws, plan(['merge', 's1'], ['merge', 's1'])).error, null, 'two merges into one is fine');
});

test('checkImportPlan: over 7 already, merges fit but new sections do not', () => {
  const ws = wsOf(...Array.from({ length: 9 }, (_, i) => sec(`s${i}`, `S${i}`)));
  assertEqual(L.checkImportPlan(ws, [{ id: 'x', action: 'merge', target: 's0' }]), { count: 9, added: 0, error: null });
  assertEqual(L.checkImportPlan(ws, [{ id: 'x', action: 'new', target: null }]).error, 'sections');
});

test('applyImportPlan: merge, replace, new and skip', () => {
  const ws = wsOf(sec('a', 'Work', 2), sec('b', 'Home', 1, 1));
  const incoming = wsOf(sec('x', 'Extra', 1, 0, 'x'), sec('y', 'Fresh', 3, 0, 'y'), sec('z', 'New one', 1, 0, 'z'), sec('q', 'Skipped', 1, 0, 'q'));
  const r = L.applyImportPlan(ws, incoming, [
    { id: 'x', action: 'merge', target: 'a' },
    { id: 'y', action: 'replace', target: 'b' },
    { id: 'z', action: 'new' },
    { id: 'q', action: 'skip' },
  ]);
  assertEqual(sectionNames(r.ws), ['Work', 'Home', 'New one']);
  assertEqual(names(r.ws.sections[0].wheel), ['a wheel 0', 'a wheel 1', 'x wheel 0']);
  assertEqual(names(r.ws.sections[1].wheel), ['y wheel 0', 'y wheel 1', 'y wheel 2'], 'replaced keeps its name');
  assertEqual(r.ws.sections[1].pile, [], 'replaced tickets go too');
  assertEqual(r.ws.sections[1].id, 'b');
  assertEqual([r.added, r.addedSections], [5, 1]);
  assertEqual(r.ws.activeId, 'a');
});

test('applyImportPlan: a new section whose id or name is taken gets a fresh one', () => {
  const ws = wsOf(sec('a', 'Work', 1));
  const r = L.applyImportPlan(ws, wsOf(sec('a', 'work', 1, 0, 'n')), [{ id: 'a', action: 'new' }]);
  assertEqual(sectionNames(r.ws), ['Work', 'work 2']);
  assert(r.ws.sections[1].id !== 'a', 'fresh id');
});

test('mergeWorkspace is applyImportPlan with the default plan', () => {
  const ws = wsOf(sec('a', 'Work', 1));
  const incoming = wsOf(sec('x', 'WORK', 2, 0, 'x'), sec('y', 'Garden', 1, 0, 'y'));
  assertEqual(L.mergeWorkspace(ws, incoming), L.applyImportPlan(ws, incoming, L.defaultImportPlan(ws, incoming)));
});

test('import what fits: lists fill up to 32, the rest is reported per section and list', () => {
  const ws = wsOf(sec('a', 'Work', 30, 31), sec('b', 'Home', 0, 0));
  const incoming = wsOf(sec('a', 'Work', 0, 0), sec('x', 'Big', 35, 0, 'x'));
  incoming.sections[0].wheel = [{ id: 'aw0', name: 'dup by id' }, { id: 'n1', name: 'a wheel 1' }, // duplicates
    ...['N1', 'N2', 'N3', 'N4'].map((n, i) => ({ id: `nn${i}`, name: n }))];
  incoming.sections[0].pile = ['T1', 'T2'].map((n, i) => ({ id: `t${i}`, name: n, done: false, pickedAt: 9 + i }));
  const plan = L.defaultImportPlan(ws, incoming);
  const refused = L.applyImportPlan(ws, incoming, plan);
  assertEqual(refused.over.map((o) => `${o.name}:${o.list}:${o.count}`), ['Work:wheel:34', 'Work:pile:33', 'Big:wheel:35']);
  const r = L.applyImportPlan(ws, incoming, plan, { fit: true });
  assertEqual(r.over, []);
  assertEqual(r.ws.sections[0].wheel.length, 32);
  assertEqual(r.ws.sections[0].pile.length, 32);
  assertEqual(r.ws.sections[2].wheel.length, 32);
  assertEqual(r.skipped, [
    { name: 'Work', list: 'wheel', names: ['N3', 'N4'] },
    { name: 'Work', list: 'pile', names: ['T2'] },
    { name: 'Big', list: 'wheel', names: ['x wheel 32', 'x wheel 33', 'x wheel 34'] },
  ]);
});

test('import what fits never counts duplicates and adds nothing to a list already over 32', () => {
  const over = sec('a', 'Old', 40);
  const r = L.mergeBackup(over, { wheel: [{ id: 'aw0', name: 'same id' }, { id: 'z', name: 'New' }], pile: [] }, { fit: true });
  assertEqual(r.state.wheel.length, 40);
  assertEqual(r.skipped, { wheel: ['New'], pile: [] });
  const r2 = L.mergeBackup(sec('b', 'B', 31), { wheel: [{ id: 'x', name: 'b wheel 3' }, { id: 'y', name: 'Fits' }], pile: [] }, { fit: true });
  assertEqual(names(r2.state.wheel).at(-1), 'Fits');
  assertEqual(r2.skipped.wheel, []);
});

test('import what fits with replace cuts the incoming lists to 32', () => {
  const ws = wsOf(sec('a', 'Work', 2));
  const r = L.applyImportPlan(ws, wsOf(sec('x', 'X', 34, 33, 'x')), [{ id: 'x', action: 'replace', target: 'a' }], { fit: true });
  assertEqual([r.ws.sections[0].wheel.length, r.ws.sections[0].pile.length], [32, 32]);
  assertEqual(r.skipped.map((s) => `${s.name}:${s.list}:${s.names.length}`), ['Work:wheel:2', 'Work:pile:1']);
});

test('addNames lists the names that did not fit', () => {
  const r = L.addNames(fullWheel(31), ['A', 'p2', 'B', '  C  ']);
  assertEqual(r.added, 1);
  assertEqual(r.fullNames, ['B', 'C']);
  assertEqual(r.skipped, 1);
});

// ---- Sync write order ----

// Apply write steps the way Chrome does: each call must leave sync within quota.
function runSteps(start, steps) {
  let cur = { ...start };
  for (const step of steps) {
    if (step.kind === 'set') cur = { ...cur, ...step.items };
    else cur = Object.fromEntries(Object.entries(cur).filter(([k]) => !step.keys.includes(k)));
    const problem = L.syncProblem(cur);
    if (problem) throw new Error(`step ${step.kind} went over: ${problem}`);
  }
  return cur;
}
const fullWs = (n, ch = 'x') => ({ sections: Array.from({ length: n }, () => fullSection(crypto.randomUUID(), ch)), activeId: null });

test('syncWriteSteps: normal changes set first, then remove', () => {
  const ws = syncWs();
  const before = L.toSyncItems(ws);
  const next = L.updateSection(ws, 'a', L.confirmPick(L.removeProject(ws.sections[0], 'w2'), 'w1', 5));
  const steps = L.syncWriteSteps(before, L.toSyncItems(next, before));
  assertEqual(steps.map((s) => s.kind), ['set', 'remove']);
  assert(L.sameSyncItems(runSteps(before, steps), L.toSyncItems(next, before)));
  assertEqual(L.syncWriteSteps(before, before), []);
});

test('syncWriteSteps: Replace past 512 entries removes first and every step fits', () => {
  const old = L.toSyncItems(fullWs(5));
  const fresh = L.toSyncItems(fullWs(5));
  assertEqual(Object.keys(old).length, 325);
  assertEqual(L.syncProblem({ ...old, ...fresh }), 'keys', 'set first would be refused');
  const steps = L.syncWriteSteps(old, fresh);
  assertEqual(steps.map((s) => s.kind), ['remove', 'set']);
  assert(L.sameSyncItems(runSteps(old, steps), fresh), 'ends at the new state');
});

test('syncWriteSteps: Replace past 100 KB (but under 512 entries) removes first', () => {
  const old = L.toSyncItems(fullWs(3, '漢'));
  const fresh = L.toSyncItems(fullWs(3, '漢'));
  assert(Object.keys({ ...old, ...fresh }).length <= L.SYNC_MAX_KEYS, 'entries fit');
  assertEqual(L.syncProblem({ ...old, ...fresh }), 'bytes');
  const steps = L.syncWriteSteps(old, fresh);
  assertEqual(steps.map((s) => s.kind), ['remove', 'set']);
  assert(L.sameSyncItems(runSteps(old, steps), fresh));
});

// ---- Deleting tickets ----

const pileOf = (...specs) => ({ wheel: [{ id: 'w', name: 'On wheel' }],
  pile: specs.map(([id, done, t]) => ({ id, name: id.toUpperCase(), done, pickedAt: t })) });

test('deleteTickets removes by id and records positions', () => {
  const s = pileOf(['a', false, 50], ['b', true, 40], ['c', false, 30]);
  const r = L.deleteTickets(s, ['b']);
  assertEqual(r.state.pile.map((p) => p.id), ['a', 'c']);
  assertEqual(r.batch, { items: [{ id: 'b', name: 'B', done: true, pickedAt: 40, index: 1 }], after: ['a', 'c'] });
  assertEqual(r.state.wheel, s.wheel, 'wheel untouched');
  assert(L.deleteTickets(s, ['nope']).state === s && L.deleteTickets(s, ['nope']).batch === null);
});

test('clearDone deletes only done tickets', () => {
  const s = pileOf(['a', true, 50], ['b', false, 40], ['c', true, 30], ['d', false, 20]);
  const r = L.clearDone(s);
  assertEqual(r.state.pile.map((p) => p.id), ['b', 'd']);
  assertEqual(r.batch.items.map((p) => [p.id, p.index]), [['a', 0], ['c', 2]]);
  assertEqual(L.clearDone(pileOf(['x', false, 1])).batch, null);
});

test('restoreTickets puts a batch back exactly (order, done, pickedAt)', () => {
  const s = pileOf(['a', true, 50], ['b', false, 50], ['c', true, 30], ['d', false, 70]);
  const r = L.clearDone(s);
  assertEqual(L.restoreTickets(r.state, r.batch), { state: s, restored: 2 });
});

test('restoreTickets after a later change goes in by pickedAt and skips ids already back', () => {
  const s = pileOf(['a', true, 50], ['b', false, 40], ['c', true, 30]);
  const r = L.clearDone(s);
  const changed = { ...r.state, pile: [{ id: 'n', name: 'N', done: false, pickedAt: 99 }, ...r.state.pile] };
  const back = L.restoreTickets(changed, r.batch);
  assertEqual(back.state.pile.map((p) => p.id), ['n', 'a', 'b', 'c']);
  assertEqual(back.restored, 2);
  const alreadyA = { ...r.state, pile: [{ id: 'a', name: 'A', done: true, pickedAt: 50 }, ...r.state.pile] };
  assertEqual(L.restoreTickets(alreadyA, r.batch).state.pile.map((p) => p.id), ['a', 'b', 'c']);
  const onWheel = { ...r.state, wheel: [...r.state.wheel, { id: 'c', name: 'C' }] };
  assertEqual(L.restoreTickets(onWheel, r.batch).restored, 1, 'not a second copy of something now on the wheel');
});

test('two batches undone newest first restore the original pile', () => {
  const s = pileOf(['a', false, 60], ['b', true, 50], ['c', false, 40], ['d', true, 30]);
  const one = L.deleteTickets(s, ['c']);
  const two = L.clearDone(one.state);
  let back = L.restoreTickets(two.state, two.batch).state;
  back = L.restoreTickets(back, one.batch).state;
  assertEqual(back, s);
});

test('restoreTickets may pass the 32 cap (the user’s own tickets coming back)', () => {
  const s = { wheel: [], pile: tickets(32) };
  const r = L.deleteTickets(s, ['T-0']);
  const refilled = { ...r.state, pile: [{ id: 'new', name: 'New', done: false, pickedAt: 9999 }, ...r.state.pile] };
  assertEqual(L.restoreTickets(refilled, r.batch).state.pile.length, 33);
});

test('a deleted ticket is removed from browser sync', () => {
  const ws = syncWs();
  const before = L.toSyncItems(ws);
  const after = L.updateSection(ws, 'a', L.clearDone(ws.sections[0]).state);
  assertEqual(L.syncWriteSteps(before, L.toSyncItems(after, before)), [{ kind: 'remove', keys: ['i:a:p1'] }]);
});

test('a delete synced from another computer is not resurrected by the merge', () => {
  const ws = syncWs();
  const base = L.toSyncItems(ws);
  const remote = L.toSyncItems(L.updateSection(ws, 'a', L.deleteTickets(ws.sections[0], ['p1', 'p2']).state), base);
  // Here nothing changed: the tickets go.
  const merged = L.joinSync(ws, remote, base);
  assertEqual(merged.sections[0].pile, []);
  assertEqual(L.fromSyncItems(L.rebaseSync(L.toSyncItems(ws, base), base, remote), 'a').sections[0].pile, []);
  // Edited here while it was deleted there: the edit wins (same rule as sections).
  const ticked = L.updateSection(ws, 'a', L.toggleDone(ws.sections[0], 'p2'));
  assertEqual(L.joinSync(ticked, remote, base).sections[0].pile.map((p) => p.id), ['p2']);
});

test('undo writes the same sync entries back', () => {
  const ws = syncWs();
  const before = L.toSyncItems(ws);
  const r = L.clearDone(ws.sections[0]);
  const cleared = L.toSyncItems(L.updateSection(ws, 'a', r.state), before);
  const undone = L.toSyncItems(L.updateSection(ws, 'a', L.restoreTickets(r.state, r.batch).state), cleared);
  assert(L.sameSyncItems(undone, before));
});

// ---- Colour themes (themes.js) ----

const themeRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex) => {
  const [r, g, b] = themeRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
// WCAG contrast ratio of two opaque colours.
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('themes: seven themes, Ticket Booth first and the default', () => {
  assertEqual(Themes.themes.map((t) => t.name), [
    'Ticket Booth', 'Catppuccin Mocha', 'Tokyo Night', 'Dracula', 'Nord', 'Gruvbox Dark', 'Rosé Pine',
  ]);
  assertEqual(Themes.DEFAULT_THEME, 'ticket-booth');
  assertEqual(Themes.themes[0].id, Themes.DEFAULT_THEME);
});

test('themes: ids and names are unique, ids are plain slugs', () => {
  const ids = Themes.themes.map((t) => t.id);
  assertEqual(new Set(ids).size, ids.length, 'ids');
  assertEqual(new Set(Themes.themes.map((t) => t.name)).size, ids.length, 'names');
  for (const id of ids) assert(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id), `id ${id}`);
});

test('themes: every theme has every token as #rrggbb, six paints and nothing else', () => {
  const keys = ['id', 'name', ...Themes.TOKENS, 'paints'].sort();
  for (const t of Themes.themes) {
    assertEqual(Object.keys(t).sort(), keys, t.id);
    for (const token of Themes.TOKENS) assert(Themes.HEX.test(t[token]), `${t.id}.${token} = ${t[token]}`);
    assertEqual(t.paints.length, Themes.PAINT_COUNT, `${t.id} paints`);
    for (const p of t.paints) assert(Themes.HEX.test(p), `${t.id} paint ${p}`);
    assertEqual(new Set(t.paints.map((p) => p.toLowerCase())).size, Themes.PAINT_COUNT, `${t.id} paints differ`);
  }
});

test('themes: the registry cannot be changed by accident', () => {
  assert(Object.isFrozen(Themes.themes) && Themes.themes.every((t) => Object.isFrozen(t) && Object.isFrozen(t.paints)));
});

test('themes: Ticket Booth keeps the original colours', () => {
  const t = Themes.resolveTheme('ticket-booth');
  assertEqual(
    [t.page, t.glow, t.panel, t.panelRaised, t.text, t.muted, t.accent, t.card, t.ink],
    ['#1F1A3D', '#2A2352', '#2C2557', '#362E68', '#F3E9D2', '#C9C3EE', '#FFD166', '#F3E9D2', '#231C48'],
  );
  assertEqual(
    [t.field, t.ticketField, t.error, t.cardError, t.stampYes, t.stampNo, t.shadow, t.backdrop, t.bulbOff],
    ['#FFFAF0', '#FFFFFF', '#EF5B3E', '#B3321C', '#1F8A7F', '#D9432A', '#0A061E', '#120E28', '#5C4C3A'],
  );
  // The blue was #4E86E4 (4.40:1 under ink); nudged to reach AA.
  assertEqual(t.paints, ['#EF5B3E', '#F2A541', '#2FA59A', '#5189E5', '#B76AD4', '#7FBF5A']);
});

test('resolveTheme: a known id gives that theme', () => {
  for (const t of Themes.themes) assert(Themes.resolveTheme(t.id) === t, t.id);
});

test('resolveTheme: unknown, missing or malformed values fall back to Ticket Booth', () => {
  const bad = [undefined, null, '', ' ', 'nope', 'Nord', 'NORD', 'nord ', 42, 0, true, {}, [], ['nord'],
    '__proto__', 'constructor', 'toString', '{"id":"nord"}'];
  for (const value of bad) assertEqual(Themes.resolveTheme(value).id, 'ticket-booth', show(value));
});

test('loadTheme: reads its own key, and survives missing, bad and blocked storage', () => {
  assertEqual(Themes.THEME_KEY, 'spinwheel:theme');
  assertEqual(Themes.loadTheme(fakeStorage({ 'spinwheel:theme': 'dracula' })).id, 'dracula');
  assertEqual(Themes.loadTheme(fakeStorage()).id, 'ticket-booth', 'missing');
  assertEqual(Themes.loadTheme(fakeStorage({ 'spinwheel:theme': 'solarized' })).id, 'ticket-booth', 'unknown');
  assertEqual(Themes.loadTheme(null).id, 'ticket-booth', 'no storage');
  assertEqual(Themes.loadTheme({ getItem() { throw new Error('blocked'); } }).id, 'ticket-booth', 'blocked');
});

test('saveTheme: writes only the theme key, never the workspace', () => {
  const ws = L.emptyWorkspace();
  const storage = fakeStorage();
  L.saveWorkspace(storage, ws);
  const before = storage.data[L.WORKSPACE_KEY];
  assert(Themes.saveTheme(storage, 'nord'));
  assertEqual(Object.keys(storage.data).sort(), [L.WORKSPACE_KEY, Themes.THEME_KEY].sort());
  assertEqual(storage.data[Themes.THEME_KEY], 'nord');
  assertEqual(storage.data[L.WORKSPACE_KEY], before, 'workspace untouched');
  assertEqual(L.loadWorkspace(storage), ws);
});

test('saveTheme: an unknown id is saved as the default; blocked storage reports false', () => {
  const storage = fakeStorage();
  Themes.saveTheme(storage, 'nope');
  assertEqual(storage.data[Themes.THEME_KEY], 'ticket-booth');
  assertEqual(Themes.saveTheme({ setItem() { throw new Error('quota'); } }, 'nord'), false);
  assertEqual(Themes.saveTheme(null, 'nord'), false);
});

test('theme is not part of a backup or of browser sync', () => {
  const storage = fakeStorage();
  Themes.saveTheme(storage, 'dracula');
  const ws = L.loadWorkspace(storage);
  assert(!/theme|dracula/i.test(L.exportWorkspace(ws, 0)), 'export');
  assert(!/theme|dracula/i.test(JSON.stringify(L.toSyncItems(ws))), 'sync');
});

test('cssVars: one variable per token and per paint, plus the name', () => {
  const t = Themes.resolveTheme('nord');
  const vars = Themes.cssVars(t);
  assertEqual(Object.keys(vars).length, Themes.TOKENS.length + Themes.PAINT_COUNT + 1);
  assertEqual(vars['--page'], t.page);
  assertEqual(vars['--panel-raised'], t.panelRaised);
  assertEqual(vars['--ticket-field'], t.ticketField);
  assertEqual(vars['--stamp-yes'], t.stampYes);
  assertEqual(vars['--paint-1'], t.paints[0]);
  assertEqual(vars['--paint-6'], t.paints[5]);
  assertEqual(vars['--theme-name'], '"Nord"');
  for (const name of Object.keys(vars)) assert(/^--[a-z]+(-[a-z0-9]+)*$/.test(name), name);
});

test('applyTheme: sets the variables, data-theme and the toolbar colour; bad ids give the default', () => {
  const props = {};
  const meta = { content: '' };
  const doc = {
    documentElement: { style: { setProperty: (k, v) => { props[k] = v; } }, dataset: {} },
    querySelector: (sel) => (sel === 'meta[name="theme-color"]' ? { setAttribute: (k, v) => { meta[k] = v; } } : null),
  };
  const t = Themes.applyTheme('gruvbox-dark', doc);
  assertEqual(t.id, 'gruvbox-dark');
  assertEqual(Themes.current.id, 'gruvbox-dark');
  assertEqual(props, Themes.cssVars(t));
  assertEqual(doc.documentElement.dataset.theme, 'gruvbox-dark');
  assertEqual(meta.content, t.page);
  assertEqual(Themes.applyTheme('nope', doc).id, 'ticket-booth');
  assertEqual(doc.documentElement.dataset.theme, 'ticket-booth');
  assertEqual(meta.content, '#1F1A3D');
});

test('mix and alpha', () => {
  assertEqual(Themes.mix('#ffffff', '#000000', 0.5), '#808080');
  assertEqual(Themes.mix('#ff0000', '#0000ff', 1), '#ff0000');
  assertEqual(Themes.mix('#ff0000', '#0000ff', 0), '#0000ff');
  assertEqual(Themes.alpha('#FFD166', 0.8), 'rgb(255 209 102 / 0.8)');
});

test('contrast helper matches known WCAG values', () => {
  assertEqual(contrast('#000000', '#ffffff'), 21);
  assertEqual(Math.round(contrast('#777777', '#ffffff') * 100) / 100, 4.48);
});

// AA: 4.5:1 for text, 3:1 for large bold text and for borders and focus rings.
test('themes: every theme meets WCAG AA on its own colour pairs', () => {
  const bad = [];
  for (const t of Themes.themes) {
    const need = (label, a, b, min) => {
      const ratio = contrast(a, b);
      if (ratio < min) bad.push(`${t.id} ${label} ${ratio.toFixed(2)} < ${min}`);
    };
    for (const bg of ['page', 'glow', 'panel', 'panelRaised']) need(`text on ${bg}`, t.text, t[bg], 4.5);
    for (const bg of ['page', 'glow', 'panel']) {
      need(`muted on ${bg}`, t.muted, t[bg], 4.5);
      need(`faint on ${bg}`, t.faint, t[bg], 4.5);
      need(`accent on ${bg}`, t.accent, t[bg], 4.5);
    }
    need('accent border on panelRaised', t.accent, t.panelRaised, 3);
    need('ink on accent', t.ink, t.accent, 4.5);
    for (const bg of ['card', 'field', 'ticketField']) need(`ink on ${bg}`, t.ink, t[bg], 4.5);
    // Secondary text on a card is ink at 70% (--ink-soft in style.css).
    need('soft ink on card', Themes.mix(t.ink, t.card, 0.7), t.card, 4.5);
    t.paints.forEach((p, i) => need(`ink on paint ${i + 1}`, t.ink, p, 4.5));
    for (const bg of ['card', 'field', 'ticketField']) need(`cardError on ${bg}`, t.cardError, t[bg], 4.5);
    need('stampYes on card', t.stampYes, t.card, 3);
    need('stampNo on card', t.stampNo, t.card, 3);
    need('error border on panel', t.error, t.panel, 3);
  }
  assertEqual(bad, []);
});

// ---- report ----
const failed = results.filter((r) => !r.ok);
const summary = `${failed.length ? 'FAIL' : 'PASS'} ${failed.length ? failed.length : results.length}`;
const lines = results.map((r) => `${r.ok ? 'ok  ' : 'FAIL'} ${r.name}${r.ok ? '' : ' — ' + r.msg}`);

if (typeof document !== 'undefined') {
  document.title = summary;
  const out = document.getElementById('out');
  out.textContent = [...lines, '', summary].join('\n');
} else if (typeof print === 'function') {
  lines.forEach((l) => print(l));
  print(summary);
  if (failed.length) throw new Error(summary); // non-zero exit for the shell
}
