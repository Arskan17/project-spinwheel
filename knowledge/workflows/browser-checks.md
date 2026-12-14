---
type: Playbook
title: Headless browser checks
description: Driving the spinwheel in user-local headless Chromium (Playwright) for UI checks and screenshots, and the traps already hit.
tags: [workflow, testing, playwright]
generated: { by: claude-code/claude-fable-5-2, at: 2026-12-12T23:20:00Z }
sources:
  - { id: hc-readme, resource: ~/.local/share/headless-chromium/README.md, title: Headless Chromium setup notes }
  - { id: session, resource: "session project-spinwheel-5 (2026-11-27)", title: Sections session }
  - { id: themes, resource: "session project-spinwheel-8 (2026-12-10)", title: Theme picker session }
  - { id: files, resource: "session project-spinwheel-9 (2026-12-13)", title: Theme import and export session }
---

# Setup

A user-local `chrome-headless-shell` + `playwright-core` exists. Always run
scripts through the wrapper, or Chromium fails on missing `libnspr4.so`:[^hc-readme]

```sh
headless-chromium-env node /tmp/check.mjs
```

```js
import { createRequire } from 'module';
import { homedir } from 'os';
const { chromium } = createRequire(`${homedir()}/.local/share/headless-chromium/`)('playwright-core');
const browser = await chromium.launch({ executablePath: process.env.HEADLESS_CHROMIUM_EXE });
```

Keep scripts and screenshots in `/tmp`, then read the PNGs to look at them.

# Examples

- Seed data before load: `page.addInitScript(() => localStorage.setItem('spinwheel:v2', …))`.
- Test migration by seeding `spinwheel:v1` instead.
- Export: `Promise.all([page.waitForEvent('download'), page.click('#export')])`
  with `acceptDownloads: true` on the context.
- Import: `page.setInputFiles('#import-file', path)`.
- Wait for a spin: `page.waitForSelector('#result[open]', { timeout: 8000 })`.
- Check widths 1440, 960, 400 and 360 (side panel).
- Touch: `browser.newContext({ hasTouch: true, isMobile: true })` and
  `page.tap(selector)`. Tap events differ from mouse (focus moves after
  `pointerup`), so test taps separately from `page.click`.

# Stand-in for chrome.storage.sync

The extension's sync can be checked on the plain web server: define
`window.chrome.storage.sync` (`get`, `set`, `remove`) and
`chrome.storage.onChanged.addListener` in `page.addInitScript`, forwarding
calls to Node with `page.exposeFunction`. Model each "computer" as its own
browser context with its own store, plus a shared server map; `set`/`remove`
change the local store, fire `onChanged` to that computer's pages, then push
to the server and pull into the other online computers (last write wins per
key, `onChanged` with the changed keys). An `online` flag queues pushes for
offline tests; throw on 8 KB / 100 KB / 512 limits like Chrome; a
`failNext` flag simulates a rate-limit refusal. The 2026-12-04 script lived
at `/tmp/sw7/sync.mjs`.

- A new computer should start with the server's data (what Chrome has after
  downloading sync); test the "data arrives late" case separately with an
  empty store.
- Pages in one context share `reducedMotion` from `newContext`; use
  `page.emulateMedia({ reducedMotion: 'no-preference' })` before `goto` for
  a page that must really spin.

# Counting saves and redraws (loops between windows)

Two pages in one context share localStorage like the side panel and a tab.
In `ctx.addInitScript`, wrap `Storage.prototype.setItem` to count writes of
`spinwheel:v2` and put a `MutationObserver` on `#wheel-list` to count
redraws; read the counters before and after one change, then again after a
pause (must not move). Put the windows on **different sections**: that's
what exposed the PR #9 save loop. Script: `/tmp/sw7/loop.mjs` (2026-12-05).

# Timers (Undo countdown)

Install a fake clock before `goto` (`await page.clock.install()`), then use
`page.clock.runFor(ms)`, not `fastForward`: `fastForward` fires each due
timer at most once, so timers set during the jump (e.g. the resume after
focus leaves the Undo notice) don't run. Move the mouse away
(`page.mouse.move(0, 0)`) first: after a click the pointer may rest on the
notice, which correctly keeps it paused. Script: `/tmp/sw7/clear.mjs`.

# Themes: contrast, pixels, no flash (2026-12-10)[^themes]

Scripts lived in `/tmp/sw8/scripts/` (tmpfs, gone after a reboot; the
ideas are what matter).

- **State driver** (`states.mjs`): one function walks the app through 21
  states (main, hub focused, picker open, both rename errors, Undo notice,
  swipe card with both stamps, result / section / delete / import / fit /
  skipped dialogs, 7 sections with disabled New section and Clear done,
  the import planner valid and invalid, empty wheel, full pile) and calls
  a `visit` callback at each. Reused by everything below. Stub
  `crypto.getRandomValues` in an init script so a spin lands the same way
  every run.
- **Contrast audit** (`audit.mjs`): at each state, in the page, for every
  visible text node, input value, placeholder and `::before`/`::after`
  text: take the computed colour, composite it over the real backgrounds
  up the tree (opacity included; page-level text is checked on both `page`
  and `glow`), and compare with 4.5:1, or 3:1 for text ≥ 24 px or bold
  ≥ 18.66 px. Then focus every control and compare its ring (outline,
  inset shadow or border) with what it lies on, 3:1; the hub's ring is
  compared with every slice paint. About 1,100 text checks and 206 rings
  per theme and width. Canvas labels aren't DOM text: `tests.js` checks
  ink on every paint instead.
- **Pixel diff against `main`** (`pixdiff.mjs`): `git archive origin/main`
  into a folder, serve both, screenshot each state full-page in both, and
  compare in a browser canvas (no image library here). Group changed
  pixels into regions and name the element under each with
  `elementsFromPoint`; that turns "31,254 pixels differ" into a short list
  of elements. Hide a new control with `addStyleTag` first.
- **No flash** (`picker.mjs`): an init script records `--page` on `<html>`
  the moment `<body>` appears and at the first animation frame; both must
  already be the saved theme. Then block `app.js` with `page.route` and
  check the page, the picker's name and the `theme-color` meta are right
  with only the head script.
- **Applied at once**: click a radio and read a canvas pixel inside the
  same `page.evaluate`, so no frame can pass in between.
- **Extension policy**: `page.route` the HTML and add the header
  `content-security-policy: script-src 'self'; object-src 'self'`, listen
  for `securitypolicyviolation`. Headless shell can't load a real
  extension, so the side panel itself is still a manual check.
- **Contact sheet** (`sheet.mjs`): screenshots as data URLs in a small
  HTML grid, then one full-page screenshot of that.

# Theme files: import, export, delete (2026-12-13)[^files]

Script `/tmp/sw9/themes.mjs` (tmpfs; the ideas are what matter), 808
checks at 1440 + 360 px, 417 at 960.

- **Import**: `page.setInputFiles('#theme-file', path)`; for an invalid or
  low-contrast file wait for `#theme-dialog[open]`, read
  `#theme-dialog-list li`, click a button in `#theme-dialog-actions`.
  After a clean import wait for `#theme-status` to fill.
- **Nothing but the theme keys is written**: wrap
  `Storage.prototype.setItem` and count per key, **only when
  `this === localStorage`** (the seeding flag in `sessionStorage` counted
  as a write at first).
- **No flash with an imported theme**: same idea as for built-ins; observe
  `document` with `subtree: true` (`document.documentElement` is still
  null when an init script runs, so observing it throws) and read
  `--page` from `documentElement.style` when `<body>` appears and at the
  first frame.
- **Canvas repainted**: don't sample one pixel (the top of the frame has a
  bulb at some sizes); count the pixels that have exactly the new panel
  colour and check the old one is gone.
- **Hostile input**: names such as `<img src=x onerror=…>` and
  `"; } body { display: none } /*` must show as text, leave `window.__xss`
  unset, and survive a reload with `app.js` blocked (the name then comes
  from `--theme-name`); colour values such as `url(…)` must be refused.
- **Panel + tab**: put the tab on another section with an inline rename
  open (press `End` first: the editor selects its text), import / replace
  / delete / undo in the panel, and check the tab's theme, its picker, the
  rename's text and focus, zero writes and zero list rebuilds in the tab.
- **Sync stand-in**: with the fake `chrome.storage.sync`, count `set` and
  `remove` before and after theme actions; they must not move.
- **Contrast of new controls**: composite each element's colour over its
  backgrounds in all seven built-in themes, in the open picker (with an
  Undo notice and a status line) and in the dialog; rings at 3:1.

# Traps already hit[^session]

- `.section-pick >> text=Work` also matches "working" in another pill's meta
  line. Use `.section-pick:has(.section-name:text-is("Work"))`.
- Dialog `close` handlers run async; reading the DOM right after clicking a
  dialog button can see the old state. Wait for the change first.
- Screenshots right after `showModal()` catch the pop-in animation half way.
- Playwright won't click an `aria-disabled="true"` button (e.g. New section
  at 7 sections); use `page.click(sel, { force: true })` to test that the
  click does nothing.
- Count changes after a dialog button (e.g. delete section) need a
  `waitForFunction`, same as the dialog-close trap above.
- `navigator.clipboard` is missing on plain `http://`; the Copy list button
  then selects the text instead, so check the status text, not the clipboard.

- A file chooser opened by a **key press** needs a `filechooser` listener
  registered *before* the key: Playwright starts intercepting choosers only
  once a listener exists, and headless Chromium cancels one nobody
  intercepts. `Promise.all([page.waitForEvent('filechooser'),
  page.keyboard.press('Enter')])` raced about 1 time in 12 (the page log
  showed click → file input click → `cancel`). Use
  `page.once('filechooser', …)`, one round trip, then the key.
- Reading the canvas with `getImageData` in a check logs Chrome's
  "willReadFrequently" warning; filter it out of the console-error list.
- The 2026-12-10 picker suite expected one Tab to leave the theme list.
  With Import and Export inside it, Tab now goes Import → Export → out.

[^hc-readme]: Headless Chromium setup notes
- A script `el.focus()` only shows `:focus-visible` after a real key press
  in that page; press Tab (or an arrow key) first, or every ring reads as
  "none".
- `innerText` applies `text-transform`, so an uppercase label comes back as
  "THEME"; compare `textContent` or the accessible name.
- Text from `::before`/`::after` is part of the accessible name
  (`getByRole('radio', { name })` then misses); use `content: "✓" / ""`.
- Chrome's computed colours for `color-mix()` come back as
  `color(srgb r g b / a)`, not `rgb()`; parse both.
- Building an object with `{ ...counters, theme: … }` silently replaced a
  counter of the same name; give test counters distinct names.

[^session]: Sections session
[^themes]: Theme picker session
[^files]: Theme import and export session
