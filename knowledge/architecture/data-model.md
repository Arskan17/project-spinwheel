---
type: Data Model
title: Data model
description: Shape of the workspace, sections, wheel items and tickets, and the rules each field follows.
tags: [architecture, state, sections]
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-04T12:00:00Z }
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

# The 32-item cap (logic.js)

| Function | Cap behaviour |
|---|---|
| `isFull(list)` | `list.length >= MAX_ITEMS` |
| `addProject` | Error `'full'` (checked after `'empty'` and `'duplicate'`) |
| `confirmPick`, `returnToWheel` | Return the **same** state when the target list is full; `app.js` checks first and explains |
| `addNames` | Also returns `full`: names that didn't fit. `app.js` refuses the whole list when `full > 0` |
| `listsOverCap(before, after)` | `['wheel', 'pile']` subset that ends over 32 **and** grew. Old over-limit lists that didn't grow pass |
| `mergeBackup` | Also returns `over` (list names) |
| `mergeWorkspace` | Also returns `over: [{ id, name, list, count }]` per section and list; the caller refuses the merge if not empty |

Merges compute the full result and report; they never truncate. Refusing is
the caller's job, so no item is ever dropped silently.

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
