---
type: Data Model
title: Data model
description: Shape of the workspace, sections, wheel items and tickets, and the rules each field follows.
tags: [architecture, state, sections]
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-06T12:00:00Z }
sources:
  - { id: logic, resource: ../../logic.js, title: logic.js }
---

# Schema

```js
// Workspace (since 2026-11-27, storage key spinwheel:v2)
{
  sections: [
    {
      id: "uuid",
      name: "Work",                       // 1-60 chars, unique per workspace (case-insensitive)
      wheel: [{ id: "uuid", name: "Slides" }],
      pile:  [{ id: "uuid", name: "Report", done: false, pickedAt: 1764240000000 }]
    }
  ],
  activeId: "uuid"                        // id of the section on screen
}
```

A section's `{ wheel, pile }` is exactly the pre-sections state, so
`addProject`, `removeProject`, `renameItem`, `confirmPick`, `toggleDone`,
`deleteTickets`, `clearDone`, `restoreTickets` (2026-12-06),
`returnToWheel`, `addNames` and `mergeBackup` all work on one section.
`renameItem(state, id, name)` finds the id on the wheel or the pile and
returns `{ state, error }` (`'empty'`, `'duplicate'`, `'missing'`); an
unchanged name returns the same state object (since 2026-11-29).[^logic]

| Field | Rule |
|---|---|
| `id` | `crypto.randomUUID()`, fallback time + random. Section ids unique. Item ids unique **within a section only**: the same item id can sit in two sections (e.g. one backup imported into both), so never dedupe item ids across sections — that once emptied sections on reload (PR #6 review) |
| `name` (project) | Trimmed, cut to 60 chars (`MAX_NAME_LENGTH`), case-insensitive unique **within a wheel** |
| `name` (section) | Same cleaning; duplicates on import get " 2", " 3"… appended |
| `pile` order | Newest pick first; merges re-sort by `pickedAt` |
| `pickedAt` | ms timestamp, must be finite and within ±8.64e15 (else Intl date formatting throws) |
| `done` | boolean |
| `wheel` / `pile` length | At most `MAX_ITEMS` (32) **each, per section** (since 2026-12-04). Over-limit data from before is loaded and kept; only growing a full list is refused |
| `sections` length | At most `MAX_SECTIONS` (7) (since 2026-12-05): 7 × (1 + 64) = 455 sync entries ≤ 512. `addSection` → error `'full'`; `sectionsFull(ws)`. More from older data is kept |

# The 32-item cap (logic.js)

| Function | Cap behaviour |
|---|---|
| `isFull(list)` | `list.length >= MAX_ITEMS` |
| `addProject` | Error `'full'` (checked after `'empty'` and `'duplicate'`) |
| `confirmPick`, `returnToWheel` | Return the **same** state when the target list is full; `app.js` checks first and explains |
| `addNames` | Also returns `full` and `fullNames`: names that didn't fit (`app.js` offers Import what fits) |
| `listsOverCap(before, after)` | `['wheel', 'pile']` subset that ends over 32 **and** grew. Old over-limit lists that didn't grow pass |
| `mergeBackup(state, inc, { fit })` | Also returns `over` (list names) and `skipped` `{ wheel, pile }` (names left out with `fit`) |
| `mergeWorkspace(ws, inc, { fit })` | `applyImportPlan` with `defaultImportPlan`; returns `over: [{ id, name, list, count }]` and `skipped: [{ name, list, names }]` |
| `defaultImportPlan`, `checkImportPlan`, `applyImportPlan` | Per-section import plans; see [backup format](/architecture/backup-format.md) |

Merges compute the full result and report. Without `fit` they never
truncate; with `fit` they stop at 32 and list every name left out, so no
item is ever dropped silently.

# Ticket delete functions (logic.js, 2026-12-06)

| Function | Does |
|---|---|
| `deleteTickets(state, ids)` | Removes those tickets; returns `{ state, batch }`, batch `{ items: [{ id, name, done, pickedAt, index }], after: [ids left] }` or null |
| `clearDone(state)` | `deleteTickets` for every `done` ticket |
| `restoreTickets(state, batch)` | Exact positions when the pile still equals `batch.after`, else by `pickedAt` (newest first); skips ids already in the section; no cap. Returns `{ state, restored }` |

# Sync functions (logic.js, 2026-12-04)

Entry layout and behaviour: [extension sync](/features/chrome-sync.md).

| Function | Does |
|---|---|
| `toSyncItems(ws, prev)` | Workspace → `{ 's:<sid>': {n,o}, 'i:<sid>:<id>': {n,o} or {n,d,t} }`, keeping `prev` order numbers |
| `fromSyncItems(items, activeId)` | Entries → cleaned workspace (via `pickWorkspace`); orphan projects go to "Restored section"; null if empty |
| `syncItemsOnly(all)` | Our entries only (`s:` / `i:` keys, object values) |
| `syncChanges(prev, next)` | `{ set, remove }`, comparing fields `n o d t`, not JSON text |
| `syncWriteSteps(prev, next)` | Ordered `[{ kind: 'set', items }, { kind: 'remove', keys }]`: set first, unless old + new together would break a quota, then remove first |
| `sameSyncItems(a, b)` | No changes between them |
| `rebaseSync(desired, base, remote)` | Three-way merge: entries changed locally since `base` keep the local value, the rest follow `remote` |
| `joinSync(local, remote, base)` | Start-up merge: rebase with a base; first time Merge-like; blank local takes remote |
| `syncUsage(items)`, `syncProblem(items)` | Conservative bytes/entries; `'keys'`, `'bytes'`, `'item'` or null |
| `saveWorkspace(storage, ws, syncBase)`, `loadSyncBase(storage)` | Base stored inside `spinwheel:v2` |

# Section functions (logic.js)

| Function | Does |
|---|---|
| `emptyWorkspace()` | One empty section "My projects" |
| `activeSection(ws)` | Active section, or the first one |
| `selectSection(ws, id)` | Switch; unknown id leaves ws unchanged |
| `updateSection(ws, id, data)` | Replace a section's wheel and pile |
| `addSection`, `renameSection` | Return `{ ws, error }`, error `'empty'` or `'duplicate'`. Add switches to the new one |
| `removeSection(ws, id)` | Keeps the last section; active moves to the next, or previous at the end |
| `isEmptySection`, `isBlankWorkspace` | Used to import straight away without asking |
| `mergeWorkspace(ws, incoming)` | See [backup format](/architecture/backup-format.md) |

[^logic]: logic.js
