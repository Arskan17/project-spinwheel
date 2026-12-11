---
type: Reference
title: Storage
description: localStorage keys and browser-sync entries the app uses, how old saves migrate, and how windows and computers stay in step.
tags: [architecture, storage, migration]
generated: { by: claude-code/claude-fable-5-2, at: 2026-12-10T21:30:00Z }
sources:
  - { id: logic, resource: ../../logic.js, title: logic.js }
  - { id: app, resource: ../../app.js, title: app.js }
  - { id: themes, resource: ../../themes.js, title: themes.js }
---

# Keys

| Key | Holds | Since |
|---|---|---|
| `spinwheel:v2` | The workspace JSON (all sections). Written on every change. In the extension, once joined to sync, it also holds `syncBase`: the sync entries this copy matches (same write, so they never disagree) | 2026-11-27 (`syncBase` 2026-12-04) |
| `spinwheel:v1` | Old single-wheel state. Read once for migration, **never written or deleted** now | 2026-11-21 |
| `spinwheel:mode` | `'spin'` or `'swipe'`, global, **per computer, never synced** (deferred owner decision) | 2026-11-23 |
| `spinwheel:theme` | Id of the colour theme (`ticket-booth`, `nord`, …), global, **per computer, never synced**, like the mode. Read by `themes.js` in `<head>` before first paint. Missing, unknown or malformed → Ticket Booth, no error, and nothing is written until the user picks one | 2026-12-10 |

The theme is **not** part of the workspace: it isn't in `spinwheel:v2`,
in `chrome.storage.sync` or in a backup file, so it can't count against
the section or item limits, cause a sync write or raise "Not synced".
Import and Replace leave it alone. If the browser blocks saving, the
theme still applies until the tab closes and the announcement says so.[^themes]

In the extension (since 2026-12-04) `chrome.storage.sync` also holds one
entry per section (`s:…`) and per project (`i:…:…`); layout, limits and
merging in [extension sync](/features/chrome-sync.md). `exportWorkspace`
never writes `syncBase`.

# Loading

`loadWorkspace(storage)`:[^logic]

1. Parse `spinwheel:v2` and clean it (bad sections dropped, section ids deduped,
   item ids deduped within each section only,
   unknown `activeId` → first section). Use it if at least one section survives.
2. Otherwise read `spinwheel:v1` with `loadState`; if it has anything, it
   becomes the only section, "My projects".
3. Otherwise an empty workspace. Never throws: storage errors and bad JSON
   fall through.

If saving fails (blocked storage, quota), the footer says "Not saved" and
that changes last only until the tab closes; the message also shows as a
banner at the top (`#sync-warn`).

# Two windows

The extension's side panel and a full tab share storage. `app.js` listens
for the `storage` event on `spinwheel:v2`, reloads, and keeps its own
`activeId` if that section still exists. Ignored while that window is spinning.[^app]
In the extension it also takes the other window's `syncBase` and then
catches up from sync; taking the workspace without its base made an older
copy look like deletions (2026-12-04). It does nothing when only the other
window's `activeId` differs, and nothing in the save path may write an
unchanged copy: each window saves its own `activeId`, so that would bounce
`storage` events between two windows forever (PR #9 review, 2026-12-05).

## Theme

A second listener handles `spinwheel:theme` (and a cleared storage, key
`null`): it applies the theme, updates the picker and repaints the canvas.
It does **not** call `render()`, so an inline rename in the other window
keeps its text and focus, and it never writes, so there is nothing to
bounce back (one `setItem` in the window that chose, none elsewhere;
headless check with the panel and tab on different sections). The list
swatches follow because they are `var(--paint-N)`, not a copied colour.

# Other computers

Only the extension syncs, through `chrome.storage.sync`; see
[extension sync](/features/chrome-sync.md). The website never syncs.

# Website vs extension

They are different origins, so their data is separate. Moving data means
Export on one and Import on the other. The website (GitHub Pages) has no
sync at all.

[^logic]: logic.js
[^app]: app.js
[^themes]: themes.js
