---
type: Playbook
title: Headless browser checks
description: Driving the spinwheel in user-local headless Chromium (Playwright) for UI checks and screenshots, and the traps already hit.
tags: [workflow, testing, playwright]
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-06T12:00:00Z }
sources:
  - { id: hc-readme, resource: ~/.local/share/headless-chromium/README.md, title: Headless Chromium setup notes }
  - { id: session, resource: "session project-spinwheel-5 (2026-11-27)", title: Sections session }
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

[^hc-readme]: Headless Chromium setup notes
[^session]: Sections session
