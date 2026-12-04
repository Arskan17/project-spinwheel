---
type: Decision Record
title: Design decisions
description: Choices already made for the spinwheel and the reasons, so new sessions don't reopen them.
tags: [decisions, design]
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-04T15:00:00Z }
sources:
  - { id: design, resource: ../docs/superpowers/specs/2026-11-21-spinwheel-design.md, title: Original design spec }
  - { id: sections-session, resource: "session project-spinwheel-5 (2026-11-27)", title: Sections implementation session }
  - { id: cap-session, resource: "owner brief in session project-spinwheel-7 (2026-12-04)", title: Cap and extension sync session }
---

# Stack

- **Plain HTML/CSS/JS, no build.** Framework + bundler and Rust/WASM were
  considered and rejected as too much fuss.[^design]
- **Randomness from `crypto.getRandomValues`**, and the spin lands at a random
  offset inside the slice, away from borders, so it never looks rigged.[^design]
- **Fonts and icons bundled** (no Google Fonts request), so the extension and
  the site work offline and make no third-party requests.

# Behaviour

- Project names: trimmed, at most 60 characters, case-insensitive duplicates
  rejected **within a wheel**. The same name may exist in different sections.
- Picking moves a project from the wheel to the top of the pile (newest first).
  "Back to wheel" appends it to the end of the wheel.
- The Spin/Swipe choice is **global**, not per section.
- Swipe: a skipped card never comes straight back; projects added mid-round
  join at the next reshuffle.

# Editing names (2026-11-29)

- Rename **in place** (inline text box), not in a dialog: fixing a typo
  should be one click and keep your place in the list.
- Same rules as adding. The duplicate check applies to the wheel only, like
  adding; tickets just can't be empty.
- Leaving the field saves; a rejected name on blur falls back to the old one
  (announced) instead of leaving a stray open editor.

# Sections (2026-11-27)[^sections-session]

- Every section has its own wheel, pile and swipe deck. Projects can't be moved
  between sections (not asked for; could be added later).
- At least one section always exists; the last one can't be deleted.
- Switching section resets the wheel rotation and starts a fresh shuffle.
- Section switching is blocked while the wheel spins or a card is flying.
- **Export always includes every section.** No per-section export.
- **Import merge matches sections by id, then by name** (case-insensitive);
  unmatched ones are added as new sections. Replace swaps the whole workspace.
- An old single-wheel backup or a name list goes into the **current** section.
- Old saves under `spinwheel:v1` are migrated into a section called
  "My projects"; the v1 key is **left in place** as a safety copy.
- Item ids only need to be unique **inside a section**; every item operation
  works within one section. Deduping them across sections on load lost data
  (caught in review of PR #6).
- Two windows (side panel + tab) may show different sections; a storage event
  keeps each window on its own section if it still exists.

# Item cap (2026-12-04)[^cap-session]

- Owner decision: **at most 32 items per list per section**: the wheel and
  Working on & done count separately. Same on the website and the extension.
- Enforced on add, pick (spin and swipe right), Back to wheel, name-list
  import and merge. Never drops data silently:
  - Older data over 32 is kept; only growing that list is blocked, with a
    message saying how many to remove.
  - Merge and name lists that don't fit are refused **as a whole**, naming
    each section and list. Partial imports were rejected: a half-done import
    is harder to reason about than "nothing changed".
  - Replace and a first import into a blank app load over-limit data as is,
    so the extension migration (Export → Import) can't lose anything.
- No ticket delete was added: Back to wheel + ✕ already frees a full pile.
  A "clear done tickets" button is a possible follow-up.

# Deferred: Spin/Swipe mode per computer (2026-12-04)[^cap-session]

- Owner decision: the Spin/Swipe choice stays **per computer**
  (`spinwheel:mode` in localStorage) and is **not synced**, even in the
  extension, which now syncs everything else. Status: **deferred**; the
  owner will revisit it later. Until then don't move it into synced
  storage.

# Extension sync (2026-12-04)[^cap-session]

- **Target is Brave**, built as for normal Chrome on `chrome.storage.sync`
  (owner's option A). Brave may not sync it: unpacked ("locally
  installed") extensions may be excluded, there are open sync bugs, and
  **Extensions** must be ticked on every device. Recorded as a known risk
  with sources in [extension sync](/features/chrome-sync.md#brave-risk).
  Possible later fix: an **unlisted Chrome Web Store** listing. No Brave
  test extension was built (owner's call).
- **One entry per section and per project**, not per section or per list:
  better merging (a pick and a tick on two computers can't lose a
  project) at the cost of the 512-entry cap (~7 full sections).
- **Full local copy always**, in localStorage, with the sync base saved in
  the same value. Sync failures never touch local data; they show
  **Not synced** in a banner and retry after 60 s.
- **Local unsynced changes win** in the three-way merge; otherwise last
  write wins per entry. A delete loses to a concurrent edit (Restored
  section) rather than dropping the edit.
- A blank install writes nothing to sync until there's data, so new
  computers don't upload an empty "My projects".
- No section limit was added; the 512-entry / 100 KB limits are documented
  and over-quota is handled with the banner.
- Active section stays per window; the website never syncs.

[^design]: Original design spec
[^sections-session]: Sections implementation session
[^cap-session]: Cap and extension sync session
