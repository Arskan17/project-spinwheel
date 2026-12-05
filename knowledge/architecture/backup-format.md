---
type: Data Format
title: Backup format and import rules
description: The JSON backup files (v1 single wheel, v2 sections), name-list imports, and what Merge and Replace do.
tags: [architecture, import, export, backup]
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-05T12:00:00Z }
sources:
  - { id: logic, resource: ../../logic.js, title: logic.js }
  - { id: readme, resource: ../../README.md, title: README }
---

# Schema

Export (`exportWorkspace`) writes `spinwheel-YYYY-MM-DD.json` (local date):

```json
{
  "app": "project-spinwheel",
  "version": 2,
  "exportedAt": "2026-11-27T09:00:00.000Z",
  "activeId": "…",
  "sections": [ { "id": "…", "name": "Work", "wheel": [ … ], "pile": [ … ] } ]
}
```

Version 1 (before sections) had `wheel` and `pile` at the top level instead
of `sections`. A raw localStorage value also parses as a backup.

# Parsing

`parseAnyBackup(text)` returns:[^logic]

- `{ kind: 'sections', ws }` when there's a `sections` array with at least one usable section,
- `{ kind: 'single', state }` for a v1 backup (has `wheel` or `pile`),
- `null` otherwise ("That file isn't a spinwheel backup").

A BOM is stripped. Bad items are dropped, names cleaned, section ids and names
made unique, and item ids and wheel names deduped **within each section** (the
same item id may appear in two sections).
Files over 1 MB are refused before reading.

# What import does

| File | App empty? | Result |
|---|---|---|
| v2 backup | Blank workspace (one empty section) | Loads straight away |
| v2 backup | Otherwise | Dialog: **Merge** (import plan, see below) or **Replace** (whole workspace) |
| v1 backup | Current section empty | Goes into the current section |
| v1 backup | Otherwise | Dialog: Merge/Replace **for the current section only** |
| `.txt` / `.csv` | any | Names added to the current section's wheel (`addNames`) |

**Merge of a v2 backup = an import plan** (since 2026-12-05). Each incoming
section gets `{ id, action, target }` with action `merge` (into an existing
section, `mergeBackup`), `replace` (an existing section keeps its id and
name, its lists become the incoming ones), `new`, or `skip`.
`defaultImportPlan`: merge by id, else by name (case-insensitive), else new.
`checkImportPlan` gives `{ count, added, error }`; `applyImportPlan` runs
replacements first, then the rest in order. `mergeWorkspace` = the default
plan. A `new` section whose id or name is taken gets a fresh id / " 2".
The active section doesn't change.

`mergeBackup` (inside one section): skips items whose id is already there and
wheel names already on the wheel; the pile is re-sorted newest first.

# Limits on import (7 sections, 32 per list)

| Import | Over a limit |
|---|---|
| Merge (v2) past 7 sections | **Planner dialog** (`#plan-dialog`): one labelled `<select>` per incoming section (Merge into “X” / Replace “X” / Add as a new section / Skip), live "N of 7 sections" (`role="status"`), Import `disabled` until `checkImportPlan` has no error. Esc/Cancel changes nothing |
| Merge (v2 or v1) or name list with a list past 32 | **Fit dialog** (`#fit-dialog`) names each section and list: **Import what fits** (`fit: true`: new items added until each list holds 32, in file order; duplicates never count) or **Cancel** (nothing changes) |
| After Import what fits | **Skipped dialog** (`#skipped-dialog`): what was left out, grouped "Section · List", in a read-only textarea with **Copy list** (Clipboard API, else selects the text for Ctrl+C: plain `http://` has no clipboard) |
| Replace, or first import into a blank app | Loaded **as is**, even past 7 sections or 32 per list: it's the user's existing data (e.g. the extension migration) |

Choosing individual items on import is on the [roadmap](/roadmap.md).

A file is treated as JSON if its name ends in `.json` or its text starts with `{`.

# Name lists

- `.txt`: whole line, commas included.
- `.csv`: first column; comma, semicolon or tab; quoted values work. A first
  row named `name(s)`, `project(s)` or `projekt(e)` is skipped.[^readme]

[^logic]: logic.js
[^readme]: README
