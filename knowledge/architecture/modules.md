---
type: Code Map
title: Modules
description: Which file does what in the spinwheel, and the rule that pure logic lives in logic.js and DOM code in app.js.
tags: [architecture, files]
generated: { by: claude-code/claude-fable-5-2, at: 2026-12-12T23:20:00Z }
sources:
  - { id: code, resource: ../../, title: Repository root }
---

# Files

| File | Role |
|---|---|
| `index.html` | Markup: masthead with the theme picker, sections nav, stage (section head, mode switch, deck, wheel), side column (add form, lists, backup), dialogs |
| `style.css` | All styles. Writes no colour out: everything comes from the theme's variables, see [visual design](/features/visual-design.md) |
| `themes.js` | The colour themes (one object of tokens each) and `resolveTheme`, `loadTheme`, `saveTheme`, `cssVars`, `applyTheme`. Since 2026-12-13 also the **logic layer for theme files and imported themes**: `parseThemeFile` (the one validator), `exportThemeFile`, `themeFileName`, the contrast maths (`contrast`, `contrastPairs`, `contrastProblems`), and the imported list (`loadCustomThemes`, `saveCustomThemes`, `addCustomTheme`, `replaceCustomTheme`, `removeCustomTheme`, `restoreCustomTheme`, `importName`, `freeThemeName`). Pure except `applyTheme`. A **plain script**, loaded in `<head>` before the stylesheet so the saved theme is there before first paint (extension pages forbid inline scripts). Exposes `globalThis.SpinwheelThemes` |
| `themes/` | `spinwheel-theme.schema.json` (JSON Schema of a [theme file](/architecture/theme-file-format.md)) and `example.json`. Read by `tests.js` only; the app never loads them |
| `logic.js` | **Pure** functions, no DOM: item changes, the 32-item cap, sections, storage load/save, sync entries and merging, backup parsing, swipe deck, spin geometry |
| `app.js` | Everything on the page: rendering, canvas wheel, spin animation, swipe drag, dialogs, export/import, section UI, browser sync in the extension |
| `tests.js`, `tests.html` | Tests for `logic.js` and for `themes.js` (registry, theme files, schema and example, imported themes). See [run and test](/workflows/run-and-test.md) |
| `manifest.json`, `background.js` | Chrome extension (side panel). See [Chrome extension](/features/chrome-extension.md) |
| `icons/`, `fonts/` | Wheel icon (SVG + PNG sizes), bundled Bricolage Grotesque + OFL licence |
| `docs/superpowers/` | Original design spec and plan from 2026-11-21 |

# The split

- `logic.js` functions take state and return **new** state; they never mutate
  input (there's a test for that). Anything you can test without a browser
  belongs here.
- `app.js` holds the live variables and calls into `logic.js`.
- Theme logic is the exception to "pure logic lives in `logic.js`": it is
  in `themes.js`, because the head script needs the validator before first
  paint and a plain script can't import a module. It is tested the same way.

# app.js essentials

- `ws` is the whole workspace; `state` is the active section's
  `{ wheel, pile }`. All wheel/deck/ticket code reads `state` and was not
  changed when sections came in.
- `commit(next, message)` writes a new `{ wheel, pile }` into the active
  section; `commitWs(next, message)` replaces the workspace. Both save, call
  `render()`, and put `message` into the `#announce` live region.
- `render()` redraws everything from state: sections, wheel list, pile, mode,
  card, canvas. Lists are rebuilt with `replaceChildren`, so restore focus
  after changes (see `focusAfterRemoval`, `focusActiveSection`).
- `setBusy(true)` during a spin makes the side column and sections nav
  `inert`. The Spin button uses `aria-disabled`, not `disabled`, so it keeps
  keyboard focus.
- `store(next)` saves locally (`saveLocal`, with `syncBase` in the
  extension) and calls `queueSync()`; the sync code (`joinWith`,
  `flushSync`, `refreshFromSync`) is in the "Browser sync" block. It starts
  with a top-level `await startSync()` near the **end** of the module, after
  every `let`/`const` it touches (earlier, it hit the temporal dead zone).
  See [extension sync](/features/chrome-sync.md).
- `resetView()` zeroes rotation and the swipe deck; called on section switch,
  new section, delete and replace-import.
- `theme` is the theme object on screen (from `SpinwheelThemes`); the
  canvas draws with it. `showTheme(id)` applies a theme and repaints the
  canvas **without** `render()`; `chooseTheme(id)` is the user's pick and
  also saves and announces. The picker code is the "Theme picker" block;
  under it "Imported themes" (`importTheme` walks one file through the
  questions with `askTheme`, a promise around `#theme-dialog`;
  `keepCustomThemes` updates the registry, saves and rebuilds the rows)
  and "Deleting an imported theme, with Undo" (`deleteTheme`,
  `doThemeUndo`). `themeUndo` and `lastDelete` are declared beside the
  ticket `undo`, so the two Ctrl+Z handlers can tell whose turn it is.
- Event handling is delegated on the lists via `data-action` / `data-id`.
- `editing` (`{ id, value, error }`) is the open name editor; `render()`
  draws it in place of the name and refocuses it if it had focus. `store()`
  saves without redrawing. See [editing names](/features/editing-names.md)
  for why a blur-save waits for the pointer to come up before redrawing.
