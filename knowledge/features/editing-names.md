---
type: Feature
title: Editing names
description: Renaming a project in place, on the wheel or on a ticket, instead of deleting and re-adding it.
tags: [feature, editing, wheel, tickets]
status: draft
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-29T14:00:00Z }
verified: { by: process:headless-chromium-check, at: 2026-11-29T12:00:00Z }
sources:
  - { id: app, resource: ../../app.js, title: app.js }
  - { id: logic, resource: ../../logic.js, title: logic.js }
  - { id: request, resource: "owner request in session project-spinwheel-6, 2026-11-29", title: Owner request }
---

Status `draft`: built on branch `ao/project-spinwheel-6/edit-items` (PR #8), not
merged into `main` yet (2026-11-29).

# What the owner asked for

"Make items editable. As of now, if there's a mistake, I can only delete and
re-enter them."[^request]

# UI

| Where | Opens the editor | Notes |
|---|---|---|
| Wheel list | `✎` button (`.edit`, `data-action="edit"`) before `✕`, or double-click the name | Button hidden while its row is being edited |
| Ticket | `Edit` link (`.ticket-edit`) after "Picked …", or double-click the name | Done tick and `pickedAt` kept |

The name becomes `input.edit-input` (maxlength 60) with `.edit-error` and the
hint "Enter saves · Esc cancels". Enter saves and focuses the edit button;
Esc cancels. An error (empty, duplicate wheel name) keeps the field open with
`aria-invalid` and is announced. Leaving the field (click or Tab) saves; if
the name is rejected then, the old name stays and that is announced.

# Implementation notes

- Logic: `renameItem` in `logic.js`, see [data model](/architecture/data-model.md).[^logic]
- State: `editing = { id, value, error }` in `app.js`, keyed by id only, so
  the editor follows the item if it moves between wheel and pile. `render()`
  draws the editor and refocuses it if it had focus (e.g. a storage event
  from another window redraws mid-edit). A `rendering` flag stops the
  removal of the focused input from counting as "leaving the field".
- **Click trap**: lists are rebuilt with `replaceChildren`. Saving on blur and
  redrawing at once would replace the button under the mouse between
  mousedown and mouseup, and the click (e.g. ✕ on another row) would be
  lost. So a blur during a pointer press only stores (`store()`), sets
  `renderPending`, and redraws on `pointerup` + `setTimeout 0`, after the
  click has run.[^app]
- After a Tab-away redraw, focus moves to the rebuilt twin of the control
  Tab landed on (same `data-action` / `data-id`).
- `startEdit` calls `focus()` **before** `select()`: `select()` isn't specified
  to move focus (WebKit doesn't), and an editor that never had focus is never
  saved or closed by a blur (PR #8 review).
- `resetView()` closes any editor (section switch, delete, replace import).

# Checked

51 logic tests. Headless Chromium: Enter/Esc, duplicate and empty errors,
ticket rename keeping done, click-away onto ✕ (rename saved and remove
worked), click-away onto another ✎, Tab-away, double-click, reload, swipe
card showing the new name, no console errors, and focus landing in the
editor with a WebKit-like `select()` stub; screenshots at 1440 and 360 px.

[^request]: Owner request
[^logic]: logic.js
[^app]: app.js
