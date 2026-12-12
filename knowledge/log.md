# Update log

## 2026-12-13
* **Creation**: Theme files, step 1 of custom themes: **Import theme…** and **Export theme** in the theme picker, imported themes under "Your themes" with ✕ and a 10 s Undo. One format, `spinwheel-theme` version 1; new concept [theme file format](/architecture/theme-file-format.md) with the schema, every validation message, the contrast pairs and the versioning rule. New `themes/spinwheel-theme.schema.json` and `themes/example.json`. 33 tests (156 total), including one that fails when schema, example, `TOKENS` and validator drift apart. Branch `ao/theme-import-export/theme-files`, PR #12 (open; the owner authorised publishing on 2026-12-13, not to be merged by the session).
* **Update**: New key `spinwheel:custom-themes` (per computer, re-validated on every load, at most 20), applied by the head script before first paint; the `storage` listener now follows imports, replacements and deletes from another window without `render()` or a write. See [storage](/architecture/storage.md).
* **Update**: `themes.js` is now the logic layer for themes: validator, export, contrast maths (moved out of `tests.js`), imported-theme list. `--theme-name` is written with a new `cssString` instead of `JSON.stringify`, since a name can come from a file. See [modules](/architecture/modules.md).
* **Decision**: Unknown keys ignored but reported; built-in names can't be taken ("Nord" → "Nord copy"); same imported name asks Replace / Keep both; low contrast warns, never blocks; cap of 20 themes and 16 KB per file; delete follows the ticket Undo pattern with the notice inside the picker. See [decisions](/decisions.md).
* **Update**: [Roadmap](/roadmap.md) gains "Custom themes: what step 1 left out" (in-app editor asking for about 8 colours, themes in backup and sync, Base16 import); "Theme in sync" stays.
* **Update**: README gains "Make your own theme" (template by export, what each of the 19 colours does, the rules, the contrast warning, schema and example).
* **Fix**: Found by the new headless checks before commit: one Ctrl+Z undid a ticket delete *and* a theme delete (both handlers ran on the same key press; each now stops when the other took it), and Delete on a theme's radio left focus on Import instead of the chosen theme.
* **Finding**: A file chooser opened by a key press needs its Playwright listener registered first, or headless Chromium cancels it (a 1-in-12 flake that looked like an app bug). See [browser checks](/workflows/browser-checks.md).
* **Update**: PR #12 opened from `ao/theme-import-export/theme-files` with the format and full example, the validation messages, the decisions, storage, what was and wasn't tested and a hand-test checklist for the owner. [PR history](/workflows/git-and-prs.md) updated.
* **Update**: PR #11 (theme picker) merged into `main` on 2026-12-11 22:55 UTC; [PR history](/workflows/git-and-prs.md) updated.

## 2026-12-10
* **Creation**: Colour themes and a theme picker: Ticket Booth (default) plus Catppuccin Mocha, Tokyo Night, Dracula, Nord, Gruvbox Dark and Rosé Pine, from the projects' published palettes. New `themes.js` (registry, loaded in `<head>` before first paint), 16 tests (123 total). `style.css` writes no colour out any more; the canvas draws from the theme. See [visual design](/features/visual-design.md). Branch `ao/theme-picker/theme-picker`, PR #11 (open; the owner authorised publishing on 2026-12-10, not to be merged by the session).
* **Update**: New key `spinwheel:theme`, per computer, outside the workspace, sync and backups; other windows follow through the `storage` event without a redraw or a write. See [storage](/architecture/storage.md).
* **Decision**: Tickets stay paper in every theme; one JS registry instead of per-theme CSS; radios for the picker; AA wins where it clashed with "Ticket Booth exactly as before" (ten small changes, listed in [visual design](/features/visual-design.md#what-changed-in-ticket-booth-2026-12-10)). See [decisions](/decisions.md).
* **Update**: [Roadmap](/roadmap.md) gains "Theme in sync" and "Light theme variants".
* **Update**: Extension 1.2.0 needs Chrome 122 (themed `::backdrop`). See [Chrome extension](/features/chrome-extension.md).
* **Finding**: Today's Ticket Booth was below AA in seven places (placeholder 3.99, disabled buttons 3.08 / 3.80 / 2.67, done ticket name 4.04, blue slice label 4.40, hub focus ring 1.7–3.0 on slices), found by the new headless contrast audit. See [browser checks](/workflows/browser-checks.md).
* **Finding**: `manifest.json` on `main` lists only the `sidePanel` permission, although the README and [Chrome extension](/features/chrome-extension.md) say `sidePanel` and `storage`. Without `storage`, `chrome.storage.sync` is undefined in the installed extension and it falls back to "Saved on this computer only". Not changed in the theme work; reported to the owner.
* **Update**: PR #11 opened with every Ticket Booth change listed, so the owner can overrule single items; the owner confirmed the AA-first rule the same day. [PR history](/workflows/git-and-prs.md) updated.
* **Update**: PR #10 (Clear done) merged into `main` on 2026-12-06 23:34 UTC; [PR history](/workflows/git-and-prs.md) updated.

## 2026-12-06
* **Update**: [Deleting tickets](/features/spin-and-swipe.md#deleting-tickets-2026-12-06): "Clear done (N)" in the Working on & done header and a ✕ per ticket, open section only, deleted for good, 10 s Undo (button or Ctrl+Z) that restores exactly. New `deleteTickets`, `clearDone`, `restoreTickets`; 9 tests incl. sync removal and no resurrection. Branch `ao/project-spinwheel-7/clear-done`, PR #10 (open).
* **Update**: Removed "Clear done tickets" from the [roadmap](/roadmap.md); [decisions](/decisions.md) record the Undo behaviour (joined deletes, section switch, other windows, sync).
* **Update**: PR #9 (cap, extension sync, 7-section cap, import dialogs) merged into `main` on 2026-12-06 04:51 UTC; [PR history](/workflows/git-and-prs.md) updated.

## 2026-12-05
* **Fix**: PR #9 review: a sync write did `set` before `remove`, and Chrome checks quotas per call, so a Replace with different ids could pass 512 entries or 100 KB halfway and be refused on every retry. New `syncWriteSteps` removes first when the in-between state wouldn't fit; 3 tests and a headless Replace check. See [extension sync](/features/chrome-sync.md).
* **Fix**: PR #9 review: with the side panel and a tab on different sections, every refresh saved an unchanged copy carrying the window's own section, firing `storage` events back and forth forever (~200 saves and redraws in 2.5 s). Saves now happen only when something changed; headless loop check added. See [extension sync](/features/chrome-sync.md).
* **Update**: PR #9 opened from `ao/project-spinwheel-7/extension-sync` with the 32-item cap, extension sync, the 7-section cap and the import dialogs (owner authorised publishing). [PR history](/workflows/git-and-prs.md) updated, including #8's merge on 2026-12-01.
* **Update**: Owner decision: at most **7 sections** (7 × 65 sync entries ≤ 512). New section greyed out with a hint at 7; older data with more kept. See [sections](/features/sections.md), [decisions](/decisions.md).
* **Update**: A merge past 7 sections opens a per-section planner (merge into / replace / add as new / skip, live "N of 7"). Lists past 32 on import now offer **Import what fits** (with a report of what was left out and Copy) or Cancel, also for name lists. New `defaultImportPlan`, `checkImportPlan`, `applyImportPlan`, `fit` option; 13 tests. See [backup format](/architecture/backup-format.md).
* **Creation**: [Roadmap](/roadmap.md) for future and deferred work (8+ sections, picking items on import, mode sync, Web Store route, clear done).

## 2026-12-04
* **Update**: [Extension sync](/features/chrome-sync.md) rebuilt for sections on the same branch (owner chose option A: build as for Chrome, record the Brave risk). One `chrome.storage.sync` entry per section and per project, full local copy always, three-way merge, Restored section for delete-vs-edit, Not synced banner. Manifest gets PR #5's `key` and `storage`. 20 sync tests; headless checks with a stand-in sync. Local commits only.
* **Fix**: Found in the headless check: a blank install uploaded an empty "My projects" before the real data arrived; it now writes nothing until there's data.
* **Fix**: Found in the headless check: a second window took the other's workspace without its sync base and deleted a just-synced project; the base is now saved inside `spinwheel:v2`. See [storage](/architecture/storage.md).
* **Decision**: Brave sync risk recorded in [decisions](/decisions.md) and the README; unlisted Chrome Web Store listing noted as a possible later fix.
* **Update**: Owner decision: at most 32 items per list (wheel, Working on & done) per section, everywhere. New `MAX_ITEMS`, `isFull`, `listsOverCap` in `logic.js`, 11 tests; blocked actions and refused imports explain themselves. See [data model](/architecture/data-model.md), [backup format](/architecture/backup-format.md), [decisions](/decisions.md). Branch `ao/project-spinwheel-7/extension-sync`, local only.
* **Decision**: Spin/Swipe mode stays per computer, not synced; deferred, the owner will revisit. See [decisions](/decisions.md).
* **Finding**: Researched whether Brave Sync carries `chrome.storage.sync`; not established, so extension sync waits for the owner. See [Chrome sync](/features/chrome-sync.md).

## 2026-11-29
* **Update**: Projects can be [renamed in place](/features/editing-names.md), on the wheel (✎) and on tickets (Edit). New `renameItem` in `logic.js`, 6 tests. PR #8 from `ao/project-spinwheel-6/edit-items`, not merged yet.
* **Fix**: Review of PR #8: on touch, tapping another row's button while editing a name lost the tap (focus moves after pointerup, so the redraw ran before the click). The blur-save now always redraws in a later task; see [editing names](/features/editing-names.md).
* **Fix**: Review of PR #8: the name editor relied on `select()` to take focus, which WebKit doesn't do. Now focused explicitly; see [editing names](/features/editing-names.md).
* **Update**: [PR history](/workflows/git-and-prs.md) brought up to date with #6, #7 and #8.

## 2026-11-28
* **Update**: PR #7 merged into `main`: this knowledge bundle and the `CLAUDE.md` that points to it.
* **Update**: PR #6 merged into `main`: [sections](/features/sections.md) are live.

## 2026-11-27
* **Creation**: Wrote this knowledge bundle (OKF v0.2) covering everything up to sections.
* **Update**: Added [sections](/features/sections.md): several wheels, each with its own pile, plus v2 backups. Branch `ao/project-spinwheel-5/sections`, not merged yet.
* **Fix**: Review of PR #6 found that loading deduped item ids across sections, emptying a section that shared ids with another. Ids are now unique per section; see [data model](/architecture/data-model.md).
* **Finding**: PR #5 (Chrome sync) was merged into the `chrome-extension` branch after that branch had already gone into `main`, so it is not on `main`. See [Chrome sync](/features/chrome-sync.md).

## 2026-11-26
* **Update**: PR #4 merged into `main`: the app is also a [Chrome extension](/features/chrome-extension.md) with a side panel. Fonts and icons bundled locally.
* **Update**: PR #5 (Chrome sync) merged, but into the stacked branch, not `main`.

## 2026-11-23
* **Update**: PR #3 merged: [swipe mode](/features/spin-and-swipe.md), a card deck as an alternative to spinning.

## 2026-11-22
* **Update**: PR #2 merged: [export and import](/architecture/backup-format.md) of JSON backups and .txt/.csv name lists.

## 2026-11-21
* **Initialization**: PR #1 merged: the wheel, the ticket pile and localStorage saving. Design in `docs/superpowers/specs/2026-11-21-spinwheel-design.md`.
