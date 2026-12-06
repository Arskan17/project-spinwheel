---
type: Feature
title: Sections
description: Separate spaces (Work, Home…), each with its own wheel, swipe deck and Working on & done tickets, picked from a list on the left.
tags: [feature, sections]
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-05T12:00:00Z }
verified: { by: process:headless-chromium-check, at: 2026-11-27T12:20:00Z }
sources:
  - { id: app, resource: ../../app.js, title: app.js }
  - { id: request, resource: "owner request in session project-spinwheel-5, 2026-11-27", title: Owner request }
---

Merged into `main` with PR #6 (branch `ao/project-spinwheel-5/sections`)
on 2026-11-28.

# What the owner asked for

"A section list on the left, where I can select, and it jumps to that space,
with its own wheel/cards and the list of working-on and open items", plus
import and export that bring back all sections with their items.[^request]

# UI

| Element | id | Notes |
|---|---|---|
| Nav | `#sections`, list `#section-list` | Buttons `.section-pick` with `aria-current="true"` on the active one; meta line "N on the wheel · M working" |
| New | `#section-new` | Opens `#section-dialog` in "new" mode; creates and switches. At 7 sections: `aria-disabled="true"` (greyed, still focusable), `title` and the visible `#section-limit` hint (its `aria-describedby`) explain; a click only announces it |
| Title | `#section-title` | Above the mode switch in the stage |
| Rename / Delete | `#section-rename`, `#section-delete` | Act on the active section. Delete hidden when only one section |
| Dialogs | `#section-dialog` (new/rename, one dialog), `#delete-dialog` | `<form method="dialog">`; validation errors keep the dialog open |

Layout: at 1100 px and up the nav is its own left column (sticky). Below that
it's a sideways-scrolling strip of pills above the stage; under 520 px the
"Sections" label is hidden and the active pill is scrolled into view
(`revealActiveSection`, horizontal only so the page doesn't jump).

# Behaviour

- **At most 7 sections** (since 2026-12-05, owner decision): one sync
  entry per section plus up to 64 per full section, 7 × 65 = 455 ≤ 512 but
  8 × 65 = 520. Older data with more is kept; the hint says how many to
  delete before adding. A merge past 7 opens the import planner (see
  [backup format](/architecture/backup-format.md)). More sections are on
  the [roadmap](/roadmap.md).
- Switching: `switchSection` → `resetView()` + `selectSection`, saved, so
  the active section is remembered. Announces "Now in X".
- Blocked while spinning or while a swipe card is flying.
- Name lists and old backups import into the current section; v2 backups
  import all sections. See [backup format](/architecture/backup-format.md).
- Data model and functions: [data model](/architecture/data-model.md).

# Checked

45 logic tests (12 for sections) and a headless Chromium run covering
migration, create/duplicate-name error/rename/delete/switch, swipe within a
section, export, merge import, reload, and spinning (nav inert), with
screenshots at 1440, 960, 400 and 360 px. Not loaded as an actual extension.

[^request]: Owner request
