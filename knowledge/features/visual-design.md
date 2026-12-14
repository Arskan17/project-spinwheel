---
type: Design Guide
title: Visual design
description: The fairground look, the seven built-in colour themes and their tokens, imported themes, the theme picker with import, export and delete, type, layout breakpoints, and the contrast and motion rules for the spinwheel UI.
tags: [design, css, themes, accessibility]
generated: { by: claude-code/claude-fable-5-2, at: 2026-12-12T23:20:00Z }
sources:
  - { id: design, resource: ../../docs/superpowers/specs/2026-11-21-spinwheel-design.md, title: Original design spec }
  - { id: css, resource: ../../style.css, title: style.css }
  - { id: themes, resource: ../../themes.js, title: themes.js }
  - { id: session, resource: "session project-spinwheel-8 (2026-12-10)", title: Theme picker session }
  - { id: files-session, resource: "session project-spinwheel-9 (2026-12-13)", title: Theme import and export session }
---

# Concept

A fairground prize wheel; a pick hands you a **ticket**, finished tickets get
punched. The wheel is the one bold thing; everything else is quiet.[^design]
That holds in every theme: tickets, the swipe card and dialogs are a light
"paper" card with dark ink, on a dark page.

# Themes (2026-12-10)

A theme is a **colour palette**, not a light/dark switch. The seven
built-in ones are all dark. They live in `themes.js` as one object each;
nothing else holds a colour.[^themes] Since 2026-12-13 a user can add
their own from a [theme file](/architecture/theme-file-format.md); see
Imported themes below.

| Id | Name | Colours from |
|---|---|---|
| `ticket-booth` | Ticket Booth (default, the original look) | this project |
| `catppuccin-mocha` | Catppuccin Mocha | github.com/catppuccin/palette `palette.json` 1.8.0 |
| `tokyo-night` | Tokyo Night | github.com/tokyo-night/tokyo-night-vscode-theme README (Night) |
| `dracula` | Dracula | draculatheme.com/spec (Classic: standard, ANSI and UI palettes) |
| `nord` | Nord | github.com/nordtheme/nord `src/nord.css` |
| `gruvbox-dark` | Gruvbox Dark | github.com/morhetz/gruvbox `colors/gruvbox.vim` |
| `rose-pine` | Rosé Pine | github.com/rose-pine/palette (main variant) |

Values were read from those sources on 2026-12-10, not recalled. Where a
dark palette has no colour that works, the value is a published colour
mixed with the theme's ink by `mix()` in `themes.js` and says so there:
the dark red for errors on a card and the stamp colours (all but Gruvbox,
which publishes "faded" colours), and Dracula's secondary text (its only
grey, Comment `#6272a4`, is 3.0:1 on its background).

## Tokens

Every theme sets all of these (a test checks it). `themes.js` puts them on
`<html>` as CSS variables (`panelRaised` → `--panel-raised`, paints →
`--paint-1` … `--paint-6`).

| Token | Use | Ticket Booth |
|---|---|---|
| `page` | Page background, slice dividers, the punched hole, `theme-color` meta | #1F1A3D |
| `glow` | Soft light at the top of the page | #2A2352 |
| `panel` | Inputs, pills, wheel frame, picker list | #2C2557 |
| `panelRaised` | Hover, Undo notice, empty wheel | #362E68 |
| `text` | Text on the page | #F3E9D2 |
| `muted` | Secondary text; rules and dashed borders are mixed from it | #C9C3EE |
| `faint` | Placeholder and disabled text: the dimmest text that is still AA | #9790BE |
| `accent` | Pointer, bulbs, hub, focus ring, primary buttons, active section, warnings | #FFD166 |
| `card` | Tickets, swipe card, dialogs, pegs on the wheel | #F3E9D2 |
| `ink` | Text on card, accent and slices; focus ring on cards and on the hub | #231C48 |
| `field` | Text boxes in dialogs | #FFFAF0 |
| `ticketField` | The rename box on a ticket | #FFFFFF |
| `error` | Invalid border on the page | #EF5B3E |
| `cardError` | Error text on a card | #B3321C |
| `stampYes` / `stampNo` | Swipe stamps | #1F8A7F / #D9432A |
| `shadow` | Drop shadows (pointer, hub, picker list) | #0A061E |
| `backdrop` | Behind an open dialog (at 72 %) | #120E28 |
| `bulbOff` | Unlit bulb on the wheel frame | #5C4C3A |
| `paints` (6) | Slice colours, list swatches | #EF5B3E #F2A541 #2FA59A #5189E5 #B76AD4 #7FBF5A |

`style.css` writes no colour out. See-through variants are mixed from the
tokens once, in `:root`: `--rule` (muted 16 %), `--dash` (50 %), `--edge`
(55 %), `--ink-body` / `--ink-lead` / `--ink-soft` (ink 80 / 75 / 70 %),
`--ink-dash` (35 %), `--ink-wash` (10 %), `--shadow-near` / `--shadow-far`
(55 / 45 %), `--dim` (backdrop 72 %). The only literals left are the mask
alphas for the ticket notches and the black shade inside the punched hole.[^css]

The canvas wheel reads the same theme object (`theme` in `app.js`); bulb
glow is accent at 80 %, the empty wheel's dashes muted at 22 %.

**Trap:** the swipe card already uses `--yes` and `--no` as stamp
*opacity* variables, so the stamp colour tokens are `stampYes`/`stampNo`.

## Adding a theme

1. Add one object to `themes` in `themes.js` with every token and six
   paints, a new slug `id` and a `name`. Cite the palette's source in a
   comment.
2. Run the logic tests. They fail if a token is missing, an id repeats, or
   a colour pair is below AA (text on page/glow/panel, ink on accent, card,
   fields and **each paint**, soft ink on card, error and stamp colours).
3. Run the headless contrast audit and the picker checks
   ([browser checks](/workflows/browser-checks.md)), and look at a contact sheet.

4. If you add or rename a **token**, that changes the
   [theme file format](/architecture/theme-file-format.md#versioning): bump
   its version, derive the token for version-1 files, and update the
   format doc, the schema, the example and the README table together (the
   tests fail until schema, example and `TOKENS` agree again).

Nothing else changes: the picker, the canvas and the CSS read the registry.

Rules of thumb found on the way: the ink must reach 4.5:1 on every paint
(Nord's red, orange and purple don't with Nord's darkest colour, so its
wheel uses frost, snow, yellow and green); `muted` and `faint` must reach
4.5:1 on `panel`, the lightest surface they sit on.

## Tickets stay paper

Design call (2026-12-10): in every theme the card is the palette's own
light foreground colour (Catppuccin rosewater, Dracula foreground, Nord
snow, Gruvbox light1, …) and the ink its darkest background. A dark
"surface" card would be closer to how those palettes are used in editors,
but tickets would blend into the panels and stop reading as tickets.

# Imported themes (2026-12-13)[^files-session]

Step 1 of custom themes: themes come in and go out as **files**. There is
no in-app editor yet ([roadmap](/roadmap.md)).

- Format, rules, messages and the contrast pairs:
  [theme file format](/architecture/theme-file-format.md).
- An imported theme is the same flat object as a built-in one, plus
  `custom: true` and an id `custom-xxxxxxxx`; the picker, `cssVars`, the
  canvas and the head script treat both alike. `resolveTheme` looks in the
  built-ins first, so a stored theme can't shadow one.
- At most **20** (`MAX_CUSTOM`). Kept per computer under
  `spinwheel:custom-themes`; see [storage](/architecture/storage.md).
- They are **not** held to AA by a test, so import runs the same
  `contrastPairs` and shows what falls short (Import anyway / Cancel).
- All the logic is in `themes.js`, not `logic.js`: the head script has to
  re-validate stored themes before first paint and can't import a module.

# Theme picker

In the masthead: a pill button "THEME ▮▮▮▮▮ name ▾" (five of the theme's
colours: page, accent, two paints, card). From 640 px it sits top right,
beside the title; below that (the 360 px side panel) it is its own row
under the tagline, left aligned, above the "Open in full tab" link.

- The button (`aria-expanded`, `aria-controls`) opens a `<fieldset>` of
  **radio buttons**: the seven built-ins, then a group "Your themes"
  (`role="group"`, hidden while empty) with one row per imported theme.
  Each row has its swatches; all radios share one name, so the arrow keys
  run through both groups. Radios give arrow
  keys, "checked" and "3 of 7" to screen readers for free; the choice is
  also announced in `#announce` ("Theme: Nord.").
- Choosing applies at once (arrow keys too), no reload, no confirm. The
  list stays open so themes can be compared; Escape, Enter on a row,
  tabbing away or a click outside close it.
- The ✓ on the chosen row is `content: "✓" / ""`, so it stays out of the
  radio's accessible name.
- No flash: `themes.js` is a plain script in `<head>`, before the
  stylesheet, and sets the variables on `<html>` before `<body>` exists.
  Extension pages forbid inline scripts (MV3), so it must be a file. Until
  `app.js` fills in the name, CSS shows it from `--theme-name`.
- No colour transition anywhere, with or without reduced motion.
- Below the rows: **Import theme…** and **Export theme** (the chosen
  theme, built-in or imported), then a status line (plain text; the
  same words go to `#announce`, the one live region, so nothing is spoken
  twice and Ctrl+Z is announced with the list closed). Tab goes from the chosen radio to the ✕ buttons
  after it, then Import, Export, and out (which closes the list).
- An imported row has a **✕** ("Delete theme *name*"); Delete on its radio
  does the same. Deleting is saved at once and shows an **Undo** notice
  inside the list for 10 s (button or Ctrl+Z; pauses on hover and focus;
  more deletes join it), the same pattern as tickets. Deleting the theme
  in use falls back to Ticket Booth; Undo selects it again if nothing else
  was chosen meanwhile. Ctrl+Z undoes whichever delete (ticket or theme)
  came last, one per press.
- The rows scroll (`.theme-list`, at most 32 rem or 60 vh) so the tools
  stay in view with 27 rows.
- Import questions use one dialog, `#theme-dialog` (`askTheme` in
  `app.js`): problems of an invalid file, pairs below AA, Replace / Keep
  both, the cap. Its list is focusable so the keyboard can scroll it, and
  every variant says what a theme file is, that Export gives a template,
  and links to "Make your own theme" in the README on GitHub. Import is
  refused while the wheel spins.

Storage and other windows: see [storage](/architecture/storage.md).

# Type

One family, Bricolage Grotesque (bundled variable font, OFL). Headlines heavy
and condensed (`font-stretch` ~78–85 %). Steps 1 / 1.25 / 1.6 / 2.4 / 3.6 rem.

# Layout breakpoints

| Width | Layout |
|---|---|
| < 640 px | Theme picker on its own row under the tagline |
| < 860 px | One column: sections strip, stage, side column |
| 860–1099 px | Sections strip across the top; wheel left, side column right |
| ≥ 1100 px | Three columns: sections, wheel, side. Max width 96 rem |

# Rules

- Motion only answers the user (spin, dialog pop, ticket arrive, card deal).
  `prefers-reduced-motion` turns animations off.
- Dialogs and tickets use a notched mask (`--notches`), so focus rings inside
  them use `--ink`. The hub's ring is `--ink` too: it lies on the slices.
- Responsive down to 360 px; visible focus everywhere.
- **WCAG AA, checked with numbers**: 4.5:1 for text (3:1 for large bold
  text such as the stamps), 3:1 for focus rings and the invalid border.
  This includes placeholder and disabled text, so unavailable buttons are
  not see-through: they use `faint` text, a lighter weight and a fainter or
  dashed border.

# What changed in Ticket Booth (2026-12-10)[^session]

Ticket Booth is pixel-identical to the pre-theme look (checked state by
state against `main` at 1440, 960 and 360 px) except where it was below
AA. Each change is the smallest that reaches it:

| Where | Before | After |
|---|---|---|
| Placeholder in "Add a project" | muted at 60 %, 3.99:1 | `faint` #9790BE, 4.67:1 |
| Placeholder in the section dialog | browser grey, 4.43:1 | soft ink, 5.81:1 |
| Disabled "New section" | whole button at 45 %, 3.08:1 | `faint` text, weight 500, faint border, 4.83:1 or better |
| Disabled "Clear done" | 45 %, 3.80:1 | `faint` text, weight 500, dashed border, 5.54:1 |
| Disabled dialog button (planner Import) | 45 %, 2.67:1 | soft ink text, dashed border, no fill, 5.42:1 |
| Done ticket's name | ink at 60 %, 4.04:1 | ink at 70 %, 5.42:1 |
| Blue slice | #4E86E4, label 4.40:1 | #5189E5, 4.55:1 |
| Section meta line (wide layout) | 80 % opacity (below AA in other palettes) | full |
| Hub focus ring | card colour, 1.7–3.0:1 on slices | ink, ≥ 4.5:1 |
| Error text on a ticket | #B3341C | #B3321C, same as dialogs (one token) |

[^design]: Original design spec
[^css]: style.css
[^themes]: themes.js
[^session]: Theme picker session
[^files-session]: Theme import and export session
