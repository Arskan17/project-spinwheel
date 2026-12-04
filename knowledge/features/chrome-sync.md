---
type: Feature
title: Chrome sync (not on main)
description: PR 5 syncs the extension's projects through chrome.storage.sync, but it was merged into a side branch and never reached main.
tags: [feature, chrome, sync, open-issue]
status: draft
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-04T12:00:00Z }
sources:
  - { id: pr5, resource: https://github.com/Arskan17/project-spinwheel/pull/5, title: "PR #5 feat: sync the extension's projects with Chrome sync" }
  - { id: faq, resource: "git show 88a5367:docs/faq.md", title: FAQ on the PR 5 merge commit }
  - { id: brave-qa, resource: https://github.com/brave/qa-resources/issues/172, title: Brave Sync v2 test plan (2020) }
  - { id: brave-4094, resource: https://github.com/brave/brave-browser/issues/4094, title: "Brave #4094 Sync extensions among desktop clients" }
  - { id: brave-46983, resource: https://github.com/brave/brave-browser/issues/46983, title: "Brave #46983 Error on App settings/Extension settings types" }
  - { id: brave-38101, resource: https://github.com/brave/brave-browser/issues/38101, title: "Brave #38101 Sync client loops on RECONFIGURATION" }
  - { id: brave-11777, resource: https://github.com/brave/brave-browser/issues/11777, title: "Brave #11777 Data types must be ticked on each new device" }
  - { id: brave-community, resource: https://community.brave.app/t/sync-not-syncing-extensions-and-extension-settings/313353, title: "Brave Community: Sync not syncing extensions and extension settings (2021)" }
---

# Status (checked 2026-11-27)

PR #5 targeted `ao/project-spinwheel-4/chrome-extension` (a stacked PR).
PR #4 merged that branch into `main` at 2026-11-26 18:18:46 UTC; PR #5 merged
into the branch 19 s later, so its merge commit `88a5367` is **only on the
side branch**, not on `main`.[^pr5]

To ship it, someone has to bring `88a5367` into `main` (new PR) and **rework
it for sections**: it changes `app.js`, `logic.js`, `tests.js`,
`manifest.json` and `README.md`, and adds `docs/faq.md`, all written for
the single-wheel state. Ask the owner before doing this.

# Rebuild for sections (2026-12-04)

The owner asked for sync to be rebuilt on `main` for sections, with **Brave**
as the target browser (Brave Sync across several computers). Before building,
the question was whether Brave Sync carries `chrome.storage.sync` at all.
It could **not** be established with reasonable confidence, so sync is on
hold until the owner decides (asked 2026-12-04).

| Evidence | Says |
|---|---|
| Brave Sync v2 test plan, 2020[^brave-qa] | "Extension settings" (the Chromium type behind `chrome.storage.sync`) is an encrypted Sync v2 type; a desktop extension-settings test passed on Brave 1.12 |
| Brave #4094, closed 2020[^brave-4094] | Extension sync on desktop fixed with Sync v2; "Extensions" must be enabled in sync settings on both devices. Tests used Web Store installs |
| Brave Community, 2021[^brave-community] | Staff: extension data sync depends on the API used, and "locally installed extensions cannot be Synced". Ours is loaded unpacked |
| Brave #46983, open since Jun 2025[^brave-46983] | "Extension settings" type "Not running", "Backend failed to download and configure type" |
| Brave #38101, open 2024–2025[^brave-38101] | Extensions never sync on a new device (reconfiguration loop); workaround: turn off History (and Open tabs) sync |
| Brave #11777[^brave-11777] | Only Bookmarks sync by default; data types must be ticked on **each** device |

If it works at all, the user needs: one Brave Sync chain on every computer,
**Extensions** ticked on each, and `brave://sync-internals` showing
"Extension settings" as running. The Brave help-centre page on sync returned
403 to automated fetches, so the official type list wasn't read.

# What PR #5 did (single wheel, for reference)

- Uses `chrome.storage.sync` in the extension only (8 KB per entry,
  512 entries, ~100 KB total), storing each project as its own entry.
- Adds a manifest `key` so the unpacked extension ID is fixed
  (`eenecdadhengejemgbbkajeogdehcfbo`) on every computer; Chrome syncs by ID.
- First start copies existing local data into sync once, merging like Import.
- Concurrent edits: different projects merge; same project, last write wins.
- Limits: about 500 projects; over quota shows **Not saved**.[^faq]

[^pr5]: PR #5
[^faq]: FAQ on the PR 5 merge commit
[^brave-qa]: Brave Sync v2 test plan (2020)
[^brave-4094]: Brave #4094 Sync extensions among desktop clients
[^brave-46983]: Brave #46983 Error on App settings/Extension settings types
[^brave-38101]: Brave #38101 Sync client loops on RECONFIGURATION
[^brave-11777]: Brave #11777 Data types must be ticked on each new device
[^brave-community]: Brave Community: Sync not syncing extensions and extension settings (2021)
