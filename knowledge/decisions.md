---
type: Decision Record
title: Design decisions
description: Choices already made for the spinwheel and the reasons, so new sessions don't reopen them.
tags: [decisions, design]
generated: { by: claude-code/claude-fable-5-2, at: 2026-12-12T23:20:00Z }
sources:
  - { id: design, resource: ../docs/superpowers/specs/2026-11-21-spinwheel-design.md, title: Original design spec }
  - { id: sections-session, resource: "session project-spinwheel-5 (2026-11-27)", title: Sections implementation session }
  - { id: cap-session, resource: "owner brief in session project-spinwheel-7 (2026-12-04)", title: Cap and extension sync session }
  - { id: clear-session, resource: "owner request in session project-spinwheel-7 (2026-12-06)", title: Clear done tickets session }
  - { id: theme-session, resource: "owner brief in session project-spinwheel-8 (2026-12-10)", title: Theme picker session }
  - { id: files-session, resource: "owner brief in session project-spinwheel-9 (2026-12-12)", title: Theme import and export session }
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
  - Merge and name lists that don't fit were first refused as a whole
    (2026-12-04); since 2026-12-05 they offer Import what fits or Cancel
    (see below).
  - Replace and a first import into a blank app load over-limit data as is,
    so the extension migration (Export → Import) can't lose anything.
- At first no ticket delete was added (Back to wheel + ✕ freed a full
  pile); on 2026-12-06 Clear done and a per-ticket ✕ came in (below).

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
- At first no section limit was added; on 2026-12-05 the owner capped
  sections at 7 so the entry cap always fits (see below).
- Active section stays per window; the website never syncs.

# Section cap and import choices (2026-12-05)[^cap-session]

- Owner decision: **at most 7 sections**, website and extension. Reason:
  each section needs 1 sync entry plus up to 64 item entries; 7 × 65 = 455
  ≤ 512, 8 × 65 = 520 > 512. "New section" is greyed out (focusable,
  explained) at 7. Older data with more is kept; only adding is blocked.
- Allowing 8+ sections is on the [roadmap](/roadmap.md): it needs another
  sync layout, trading per-project merging for last-write-wins per section.
- A merge past 7 sections opens a **planner** per incoming section (merge
  into / replace / add as new / skip) instead of refusing. Replace keeps
  the existing section's name and id. Two replacements of one section are
  blocked; two merges into one are fine.
- Lists past 32 on import: **Import what fits** (fill to 32 in file order,
  then list what was left out, with Copy) or **Cancel**. This replaces the
  2026-12-04 "refuse the whole import" rule. Duplicates never count.
  Choosing items one by one is on the [roadmap](/roadmap.md).
- Replace and a first import into a blank app still load the file as is
  (migration safety).

# Deleting tickets (2026-12-06)[^clear-session]

- Owner decisions: **Clear done** acts on the **open section only**;
  cleared or ✕-deleted tickets are **deleted for good** (no archive, not
  back to the wheel); the safety net is a **10 s Undo**, no confirm dialog;
  the button lives in the Working on & done header as "Clear done (N)",
  greyed out but accessible when nothing is done.
- Delete first, undo by re-adding the same tickets (same ids, done,
  pickedAt): the delete is saved and synced at once, so other windows and
  computers never hold a "pending" state, and closing the window can't
  leave a half-deleted list. Undo restores exact positions if nothing
  changed, else by pick date; never twice.
- One Undo at a time; deletes in the same section join it, a delete in
  another section ends it. It survives switching sections (says which
  section), ends when its section is deleted, and only the deleting window
  shows it. Countdown pauses on hover/focus (WCAG 2.2.1 timing). Ctrl+Z
  outside text fields.
- Undo may push the pile past 32: restored tickets are the user's own data
  (same rule as older over-limit data).
- Sync: a deleted ticket is an `i:` entry removed; another computer that
  didn't touch it drops it (no resurrection by the three-way merge); an
  edit made there meanwhile wins, as for sections.

# Colour themes (2026-12-10)[^theme-session]

- Owner brief: a **theme picker** with signature palettes, a first version
  "for now": Ticket Booth (default) plus Catppuccin Mocha, Tokyo Night,
  Dracula, Nord, Gruvbox Dark and Rosé Pine. A theme is a palette, **not**
  a light/dark toggle; all seven are dark. Light variants are on the
  [roadmap](/roadmap.md).
- **Official colours only**, read from each project's own source. Where a
  dark palette has nothing dark enough for text on a light card, a
  published colour is mixed with the theme's ink, in the open, in
  `themes.js`.
- **One registry, in JS** (`themes.js`), applied as CSS variables on
  `<html>`. Not per-theme CSS blocks: the canvas, the picker's swatches
  and the tests all need the values, and a second copy in CSS would drift.
- It is a plain script in `<head>`, not a module and not inline: it must
  run before first paint, and extension pages forbid inline scripts.
- **Tickets stay paper** in every theme (light card, dark ink), to keep
  the ticket idea readable; see [visual design](/features/visual-design.md).
- **Per computer**, own key `spinwheel:theme`, like Spin/Swipe mode: not
  in the workspace, sync or backups. Syncing it is on the
  [roadmap](/roadmap.md), next to mode sync.
- The picker is a button plus **native radio buttons**, not a custom
  listbox: less code, and the keyboard and screen-reader behaviour comes
  from the browser. A native `<select>` can't show swatches.
- **AA beats "exactly as before".** The brief asked for Ticket Booth to
  look exactly as it did and for every theme to meet AA, including
  disabled and hint text and focus rings. Ticket Booth missed AA in a few
  places, so those got the smallest change that reaches it (listed in
  [visual design](/features/visual-design.md)); everything else is
  pixel-identical. Reported to the owner as a decision they can reverse.
- Extension needs **Chrome 122** now (was 116): the dialog backdrop takes
  its colour from a theme variable, and `::backdrop` inherits variables
  only from 122.

# Theme files: import and export (2026-12-13)[^files-session]

Step 1 of custom themes. Owner brief: users bring themes in and take them
out as files, in **one predefined JSON format** that is written down and
validated against exactly; no in-app editor, and themes stay out of the
workspace backup and out of sync. Full spec:
[theme file format](/architecture/theme-file-format.md).

- **Flat and hand-writable**: `format`, `version`, `name`, `colors` (the
  19 tokens), `paints` (6). No id in the file; the app makes one.
- **Colours kept as written** (`#RRGGBB`, either case), not re-cased, so
  export then import is identical without a footnote.
- **Unknown keys are ignored and reported** in a note, with "Did you mean"
  for a near miss. Refusing them would break files with a harmless extra
  (`author`, `$schema`); ignoring them silently would hide typos. The
  JSON Schema does flag them, so an editor underlines the typo.
- **A newer `version` is refused with one message** and nothing else is
  judged; a version-1 file must always import (new tokens get derived).
- **Low contrast warns, never blocks** (owner's rule): same pairs as the
  built-ins' test, shown with ratio and minimum, Import anyway or Cancel.
- **A built-in's name is never taken over**: a file called "Nord" is
  imported as "Nord copy" and the result says so. Refusing it would make
  the main path (export a built-in, tweak, import) fail on the first try.
- **Same name as an imported theme: Replace / Keep both / Cancel.**
  Replace keeps the id and the place in the list, so a theme in use stays
  in use and other windows repaint; Keep both numbers the name ("Dusk 2").
- **Cap of 20 imported themes**, with a message to delete one; a
  same-named file can still replace at the cap. 20 × under 1 KB is far
  below any storage limit; the cap keeps the picker usable.
- **File cap 16 KB**, checked before reading and before parsing.
- **Delete uses the ticket pattern**: saved at once, 10 s Undo (button in
  the picker, or Ctrl+Z), no confirm dialog. The notice lives **inside the
  picker list**, because that is where focus is; closing the list hides it
  but Ctrl+Z still works until the time is up. Deleting the theme in use
  falls back to Ticket Booth, and Undo selects it again unless another
  theme was chosen meanwhile.
- **Own storage key**, `spinwheel:custom-themes`, per computer, beside
  `spinwheel:theme`; re-validated on every load, bad entries dropped
  without a word. See [storage](/architecture/storage.md).
- **The logic is in `themes.js`, not `logic.js`.** The brief says "one
  validator in the logic layer"; the head script must re-validate stored
  themes before first paint, and a plain script can't import a module, so
  the theme logic layer is `themes.js` (pure, unit tested).
- **The contrast maths moved from `tests.js` to `themes.js`** so the app's
  warning and the built-ins' test use one copy.
- **The help link in the import dialog goes to the README on GitHub**
  (`…/project-spinwheel#make-your-own-theme`): the app has no page of its
  own for instructions. A fork would have to change that URL.
- Not done on purpose: see the [roadmap](/roadmap.md).

[^design]: Original design spec
[^sections-session]: Sections implementation session
[^cap-session]: Cap and extension sync session
[^clear-session]: Clear done tickets session
[^theme-session]: Theme picker session
[^files-session]: Theme import and export session
