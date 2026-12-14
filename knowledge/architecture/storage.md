---
type: Reference
title: Storage
description: localStorage keys and browser-sync entries the app uses, how old saves migrate, and how windows and computers stay in step.
tags: [architecture, storage, migration]
generated: { by: claude-code/claude-fable-5-2, at: 2026-12-12T23:20:00Z }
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
| `spinwheel:theme` | Id of the colour theme (`ticket-booth`, `nord`, … or an imported one, `custom-xxxxxxxx`), global, **per computer, never synced**, like the mode. Read by `themes.js` in `<head>` before first paint. Missing, unknown or malformed → Ticket Booth, no error, and nothing is written until the user picks one | 2026-12-10 |
| `spinwheel:custom-themes` | The themes imported from [theme files](/architecture/theme-file-format.md): `{ "version": 1, "themes": [ { "id", "name", "colors", "paints" } ] }`, at most 20. **Per computer, never synced, not in a backup.** Read and re-validated by `themes.js` in `<head>` before first paint | 2026-12-13 |

The theme is **not** part of the workspace: it isn't in `spinwheel:v2`,
in `chrome.storage.sync` or in a backup file, so it can't count against
the section or item limits, cause a sync write or raise "Not synced".
Import and Replace leave it alone. If the browser blocks saving, the
theme still applies until the tab closes and the announcement says so.[^themes]

The same holds for **imported themes** (2026-12-13): their own key, never
`store()`, never `queueSync()`. Importing, replacing, deleting and Undo
write only `spinwheel:custom-themes` and `spinwheel:theme` (headless check
with a stand-in for `chrome.storage.sync`: no sync write, no banner, and
the workspace export holds no theme). With storage blocked they work
until the tab closes and the status line says so.

## Imported themes on load

`loadCustomThemes` → `parseCustomThemes`: never throws. The value must be
an object with a `themes` array; each entry needs an id matching
`custom-[a-z0-9]{4,24}` that hasn't appeared yet, and must pass
`readTheme`, the same check a theme file gets (name, all 19 colours as
`#RRGGBB`, exactly 6 paints). Anything else is **dropped quietly**; at
most 20 are kept; a value over 327,680 characters (20 × 16 KB) is ignored unread.
Nothing is written back on load. If `spinwheel:theme` names a theme that
was dropped or deleted, the page shows Ticket Booth (the key is left as it
is). The head script does this before `<body>` exists, so an imported
theme doesn't flash either, with no inline script (MV3).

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

Since 2026-12-13 the same listener also handles `spinwheel:custom-themes`:
it reloads the list, rebuilds "Your themes" if it differs (`sameTheme`
compares content, since every load makes new objects), then shows the
chosen theme, repainting only if its colours changed (a Replace keeps the
id) or it is gone (→ Ticket Booth). Still no `render()` and no write.

Write order matters, because the other window gets one event per key:
**import** writes the list, then the choice; **deleting the theme in use**
writes the choice (Ticket Booth), then the list. Either way no window ever
looks up an id that isn't there yet or is already gone. Only the window
that deleted offers Undo; the restore reaches the others as a normal
change.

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
