---
type: Feature
title: Extension sync
description: The extension keeps its full local copy and syncs sections and projects across computers through chrome.storage.sync, one entry per section and per project.
tags: [feature, chrome, brave, sync, extension]
status: draft
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-06T12:00:00Z }
verified: { by: process:headless-chromium-check-with-fake-storage-sync, at: 2026-12-04T15:00:00Z }
sources:
  - { id: logic, resource: ../../logic.js, title: logic.js }
  - { id: app, resource: ../../app.js, title: app.js }
  - { id: readme, resource: ../../README.md, title: README }
  - { id: brief, resource: "owner brief and option-A decision in session project-spinwheel-7 (2026-12-04)", title: Owner brief }
  - { id: pr5, resource: https://github.com/Arskan17/project-spinwheel/pull/5, title: "PR #5 feat: sync the extension's projects with Chrome sync" }
  - { id: chrome-docs, resource: https://developer.chrome.com/docs/extensions/reference/api/storage, title: chrome.storage API reference }
  - { id: brave-qa, resource: https://github.com/brave/qa-resources/issues/172, title: Brave Sync v2 test plan (2020) }
  - { id: brave-4094, resource: https://github.com/brave/brave-browser/issues/4094, title: "Brave #4094 Sync extensions among desktop clients" }
  - { id: brave-46983, resource: https://github.com/brave/brave-browser/issues/46983, title: "Brave #46983 Error on App settings/Extension settings types" }
  - { id: brave-38101, resource: https://github.com/brave/brave-browser/issues/38101, title: "Brave #38101 Sync client loops on RECONFIGURATION" }
  - { id: brave-11777, resource: https://github.com/brave/brave-browser/issues/11777, title: "Brave #11777 Data types must be ticked on each new device" }
  - { id: brave-community, resource: https://community.brave.app/t/sync-not-syncing-extensions-and-extension-settings/313353, title: "Brave Community: Sync not syncing extensions and extension settings (2021)" }
---

Status `draft`: built 2026-12-04/05 on branch `ao/project-spinwheel-7/extension-sync`,
merged into `main` with PR #9 on 2026-12-06. Not tested in a real browser
across two computers.

# History

PR #5 (2026-11-26) built Chrome sync for the old single wheel but was merged
into the side branch `ao/project-spinwheel-4/chrome-extension` (merge commit
`88a5367`) after that branch had gone into `main`, so it never shipped.[^pr5]
The rebuild for sections reuses its manifest `key`, the set-then-remove
write order, the field-wise entry comparison and the "refresh only after a
whole write settles" rule (both from PR #5's reviews).

The owner's target is **Brave** with Brave Sync on several computers. It
could not be confirmed that Brave Sync carries `chrome.storage.sync` (see
[Brave risk](#brave-risk)); the owner chose to build it as for normal
Chrome and record the risk (option A, 2026-12-04).[^brief]

# Storage layout

`chrome.storage.sync` quotas: 102 400 bytes total, 8 192 per entry
(key + JSON value, UTF-8), 512 entries, 120 writes a minute, 1 800 an hour.[^chrome-docs]

| Key | Value | Notes |
|---|---|---|
| `s:<sectionId>` | `{ n: name, o: order }` | One per section |
| `i:<sectionId>:<itemId>` | wheel `{ n, o }` / ticket `{ n, d: 0\|1, t: pickedAt }` | One per project; ids URI-encoded so a `:` in an imported id can't collide |

- Not synced: `activeId` (each window/computer shows its own section) and
  `spinwheel:mode` (Spin/Swipe stays per computer, a deferred owner
  decision, see [decisions](/decisions.md)).
- Order: wheel by `o` then id; tickets by `t` newest first, then id;
  sections by `o` then id. `toSyncItems(ws, prev)` keeps existing `o`
  values while they still increase, so append/remove rewrites one entry.
- Picking, ticking, renaming a project rewrites **only its entry**; a
  project is never in two entries, so it can't vanish between the lists.

Why per project and not one entry per section or list: per-list entries
fit ~13 full sections, but a pick on one computer and a tick on another
would each rewrite a whole list and one would lose the other's project.
Per project costs entries (512 cap) but merges far better.

# Limits (measured with `syncUsage`)

| Case | Full section (32 + 32) | Full sections that fit |
|---|---|---|
| 20-char ASCII names | 7.6 KB | 7 (512-entry cap; bytes would allow 13) |
| 60-char ASCII names | 10.2 KB | 7 (entries); bytes allow 10 |
| 60-char "ä" names | 13.9 KB | 7 |
| 60-char CJK names | 17.7 KB | 5 (bytes) |

So: **512 entries = sections + projects + tickets**. Since 2026-12-05 the
app allows **at most 7 sections** (owner decision), so the 32 + 32 + 7 limits
always fit the entry cap (7 × 65 = 455); only older data with more than 7
sections, or very long non-Latin names (bytes), can still go over, and that
shows the Not synced banner. Name length stays 60.

**Roadmap: 8+ sections.** Capped at 7 for now. Allowing more needs a
different layout, e.g. one entry per section holding its lists, with the
tradeoff that same-section edits on two computers become last-write-wins
per section (a pick on one and a tick on the other could lose a project).
See [roadmap](/roadmap.md). Biggest single entry is well under 1 KB, so the 8 KB
per-entry limit never binds. `syncUsage` over-estimates on purpose: `<`,
`>`, `&`, U+2028/9 count as 6 bytes (Chromium's JSON writer may escape
them).

# Behaviour (app.js)

- **Local copy always.** The workspace is saved to localStorage
  (`spinwheel:v2`) on every change, as on the website, with the sync base
  (`syncBase`) inside the same value. See [storage](/architecture/storage.md).
- **Start (`startSync` → `joinWith`)**: read all of sync, then
  `joinSync(local, remote, base)` from `logic.js`:
  - with a base: three-way merge (`rebaseSync`), so local changes that never
    reached sync (offline, over quota, closed too soon) survive;
  - first time on this computer: merge like Import → Merge;
  - **blank local + empty sync: stay unjoined and write nothing.** A fresh
    install never uploads an empty "My projects" before the other
    computers' data arrives (found in the headless check). It joins when
    data arrives (takes it as is) or the user makes a real change.
- **Writes (`queueSync`/`flushSync`)** run one at a time from the latest
  workspace, following `syncWriteSteps(synced, desired)`: normally `set`
  new/changed entries first, then `remove`, so a failed write never leaves
  projects missing. Chrome checks quotas **per call**, so if old + new
  together (`{ ...synced, ...set }`) would pass 512 entries or 100 KB while
  the end state fits, it removes first, then sets. Otherwise a Replace with
  different ids (e.g. 5 full sections over 5 full sections = 650 entries)
  was refused on every retry, for good (PR #9 review). Over quota at the
  end state (`syncProblem(desired)`) nothing is written.
- **Changes from elsewhere** (`chrome.storage.onChanged`, other computers
  and the panel/tab on this one): `refreshFromSync` waits until no write is
  in flight, re-reads everything, redoes the read if a write started
  meanwhile, and merges with `joinWith`. Deferred while spinning or a card
  flies (`remoteWaiting`), applied when the result dialog closes or the
  card lands.
- **Two windows on one computer** also get the `storage` event: the window
  takes the other's workspace **and its `syncBase`** together. Taking only
  the workspace made an older copy look like local deletions and removed a
  just-synced project (caught in the headless check).
- **Never save an unchanged copy.** The saved value carries the window's own
  `activeId`, so every save fires a `storage` event in the other window.
  `joinWith` saves only on the first join, when the result changed, or when
  the sync base changed; the `storage` handler returns early when only the
  other window's section differs, and redraws / refreshes only for what
  changed. Before this, panel and tab on different sections saved and
  redrew ~200 times in 2.5 s after one change, forever (PR #9 review).
- **Failures**: `Not synced: …` in the save note **and** a banner at the
  top (`#sync-warn`, `role="alert"`), visible in the side panel. A refused
  write sets a 60 s back-off (no instant retry loop under rate limits); the
  next user change or the timer retries. Local data is never touched.
- **No sync API** (website, or `get` throws): local only; the extension says
  "Saved on this computer only".

# Concurrent edits

| Situation | Result |
|---|---|
| Different projects / sections | Both kept |
| Same project changed on both | Last write wins, everywhere |
| Same section renamed on both | Last write wins |
| New sections, same name, on both | Both kept; one shown as "Name 2" (`uniqueName`) |
| Same new project name on one wheel | Shown once (wheel names dedupe on load) |
| Section deleted on A, its projects edited on B | Edited projects come back in "Restored section"; untouched ones stay deleted |
| Ticket deleted / cleared on A (2026-12-06) | Its `i:` entry is removed; B drops it on refresh or next start (base had it, remote doesn't, B didn't change it), even if B was offline. Undo on A writes the same entries back. If B **changed** that ticket meanwhile (e.g. ticked it offline), the edit wins and it comes back, same rule as sections |
| Reorders | No manual reorder exists; concurrent appends tie-break by id, same order everywhere |
| Change arrives mid-spin | Applied after the result dialog closes |
| Cap | Two computers can push a list to 33; kept as is, adding blocked (cap rule) |

# Extension ID

`manifest.json` has PR #5's `key`, so the unpacked ID is
`eenecdadhengejemgbbkajeogdehcfbo` on every computer (checked: SHA-256 of
the key → a–p). The owner's existing install has a path-based ID, so the
data has to move once with Export → remove old → Load unpacked → Import;
steps in the README ("Moving to the syncing version").

# Brave risk

Recorded as a known risk at the owner's request (2026-12-04).

| Evidence | Says |
|---|---|
| Brave Sync v2 test plan, 2020[^brave-qa] | "Extension settings" (the type behind `chrome.storage.sync`) is a Sync v2 type; a desktop test passed on Brave 1.12 |
| Brave #4094, closed 2020[^brave-4094] | Extension sync on desktop fixed with Sync v2; tests used Web Store installs |
| Brave Community, 2021[^brave-community] | Staff: "locally installed extensions cannot be Synced". **Ours is unpacked** |
| Brave #46983, open since Jun 2025[^brave-46983] | "Extension settings" not running: "Backend failed to download and configure type" |
| Brave #38101, open 2024–25[^brave-38101] | Extensions never sync on a new device; workaround: turn off History (and Open tabs) sync |
| Brave #11777[^brave-11777] | Only Bookmarks by default; **Extensions must be ticked on every device** |

Check with `brave://sync-internals` → type "Extension settings" running,
entry count rising after a change. If Brave doesn't sync it, the app keeps
working per computer and Export/Import still moves data. Possible later
fix: publish as an **unlisted Chrome Web Store** item so it's no longer a
"locally installed" extension (needs a developer account and review).

# Checked (2026-12-04)

- 82 logic tests (20 for sync).
- Headless Chromium with a stand-in `chrome.storage.sync` (per-computer
  store, shared server, last-write-wins per key, offline switch, real
  quota errors), 30 checks, three clean runs: upload from existing data;
  blank install takes sync; late-arriving data with no empty section
  uploaded; live add; mode not synced; offline rename + tick + add merge;
  same-project conflict converges; delete vs edit → Restored section;
  same-name new sections; change made offline then closed reaches the
  other computer on reopen; refused write → banner, local kept, next
  change syncs; 599 entries → banner, reload keeps all; back under quota
  clears it; panel + tab in step; mid-spin change waits for the dialog;
  website unchanged. No console errors.
- **Not checked:** a real Chrome or Brave, real Google/Brave sync, two real
  computers, the side panel in Brave.

# Owner's manual test list

1. Migration on computer 1: Export in the old install, remove it, Load
   unpacked the new folder, check the ID, Import. Everything there?
2. Brave Sync on both computers with **Extensions** ticked on each;
   `brave://sync-internals` shows "Extension settings".
3. Computer 2: Load unpacked, wait. Do the sections arrive? (If not after a
   few minutes, try turning History sync off, #38101.) No extra empty
   "My projects"?
4. Add, rename, pick, tick on 1; see it on 2 (and back).
5. Turn Wi-Fi off on 2, change a project there and a different one on 1,
   reconnect: both kept.
6. Delete a section on 1 while 2 is offline and edits a project in it:
   "Restored section" appears.
7. Spin/Swipe differs per computer and stays that way.
8. Side panel opens in Brave (else use the `?view=tab` address).
9. Optional: import a big backup to see the **Not synced** banner, then
   delete sections until it clears.

[^pr5]: PR #5
[^brief]: Owner brief
[^chrome-docs]: chrome.storage API reference
[^brave-qa]: Brave Sync v2 test plan (2020)
[^brave-4094]: Brave #4094 Sync extensions among desktop clients
[^brave-46983]: Brave #46983 Error on App settings/Extension settings types
[^brave-38101]: Brave #38101 Sync client loops on RECONFIGURATION
[^brave-11777]: Brave #11777 Data types must be ticked on each new device
[^brave-community]: Brave Community: Sync not syncing extensions and extension settings (2021)
