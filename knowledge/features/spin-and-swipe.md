---
type: Feature
title: Spin, swipe and tickets
description: Picking a project by spinning the wheel or swiping cards, and the Working on & done pile it lands in.
tags: [feature, wheel, swipe, tickets]
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-06T12:00:00Z }
sources:
  - { id: readme, resource: ../../README.md, title: README }
  - { id: logic, resource: ../../logic.js, title: logic.js }
---

# Spin

- The hub is the Spin button. Spin lasts 4.5 s (0.6 s with reduced motion),
  5–8 full turns, ease-out cubic, landing 15–85 % into a uniformly picked slice.
- Geometry in `logic.js`: `pickIndex`, `targetRotation`, `indexAtPointer`.
  Slice i spans `[i·w, (i+1)·w)` clockwise from the top pointer at rotation 0.[^logic]
- The canvas draws marquee bulbs that chase while spinning, pegs, and labels
  that shrink up to 20 % then truncate with "…".
- `sliceColors` cycles 6 paints so neighbours (incl. last→first) differ.
- Result `<dialog>`: **Work on this** (`confirmPick`) or **Spin again**.

# Swipe

- Cards dealt one at a time in random order (`shuffle`, `drawCard`).
  Right / → / **Work on this** = pick; left / ← / **Skip** = next card.
- A skipped card never comes straight back; when the deck runs out the whole
  wheel reshuffles; projects added mid-round join next round.[^readme]
- Drag: accepted past 35 % of card width, or a flick (> 40 px, > 0.6 px/ms).
- Mode is saved in `spinwheel:mode` and shared by all sections. It stays
  **per computer** and is never synced (deferred decision, see [decisions](/decisions.md)).

# Tickets (Working on & done)

- Picked projects move to the top of the pile with `pickedAt`.
- Checkbox toggles `done` (struck through with a punched hole); **Back to
  wheel** returns it to the end of the wheel.
- New tickets get the `arrive` animation (`arrivingId`).
- **Cap (2026-12-04):** with 32 tickets, `#pick-note` above the wheel says
  the list is full; Spin and swipe-right do nothing but announce it (the
  card settles back). Back to wheel is refused into a full wheel, with the
  message in `#add-error`. Make room with Clear done, a ticket's ✕, or Back
  to wheel. See [data model](/architecture/data-model.md).

# Deleting tickets (2026-12-06)

Owner request: "Clear done tickets" plus a single-ticket delete, in the open
section only, deleted for good, with a 10 s Undo instead of a confirm.

| Element | id / class | Notes |
|---|---|---|
| Header row | `.pile-head` | `#pile-heading` + `#clear-done` |
| Clear done | `#clear-done` | Text "Clear done (N)". N = 0: `aria-disabled="true"` (greyed, still focusable), `title` and `aria-describedby="clear-hint"`; a click shows `#clear-hint` and announces it |
| Ticket ✕ | `.ticket-remove`, `data-action="delete"` | Fourth grid column, `aria-label="Delete ticket X"` |
| Undo notice | `#undo`, `#undo-text`, `#undo-btn` | Inline above the tickets (no fixed toast: fits 360 px and the side panel) |

Behaviour (`app.js`, "Deleting tickets, with Undo"):

- Delete/clear is committed (saved, synced) **at once**; `undo` keeps
  `{ sectionId, batches }` from `deleteTickets` / `clearDone` for
  `UNDO_MS` (10 s). Undo runs `restoreTickets` for the batches newest first:
  exact positions if the pile is unchanged, else by `pickedAt`; ids already
  back are skipped; the 32 cap isn't applied to restored tickets.
- More deletes **in the same section** join the pending Undo ("N tickets
  deleted"); a delete in **another section** makes the earlier one final.
- **Switching section** keeps the notice ("… from “Work”"); Undo restores
  into that section without switching. If the section is deleted (or gone
  after Replace), the notice disappears (`renderUndo`).
- **Other window / sync:** they see the delete immediately and the restore
  after Undo; only the deleting window offers Undo. Closing the window
  makes the delete final.
- **Timer:** pauses on `pointerenter` / `focusin` of `#undo`, resumes with
  the time left (at least 3 s) when neither hover nor focus remains.
- **Keyboard / screen reader:** after ✕ focus goes to the next ticket's ✕
  (or Undo if none); after Clear done to Undo; after Undo to the first
  restored ticket's ✕. Ctrl+Z / ⌘Z undoes unless focus is in an input,
  textarea, select or a dialog is open. Each step is announced in
  `#announce` ("Deleted “X”. Undo with the Undo button or Ctrl+Z within 10
  seconds."). If the notice expires with focus inside, focus moves to
  Clear done.

Checked: 9 logic tests; headless 60 checks at 1440 and 360 px (exact
restore by button and Ctrl+Z, joined deletes, timer pause and expiry,
disabled hint, section switch and delete, delete in another section,
panel + tab, two computers incl. an offline one), no console errors.

[^readme]: README
[^logic]: logic.js
