---
type: Data Format
title: Theme file format
description: "The spinwheel-theme JSON file (version 1) that Import theme reads and Export theme writes: schema, fields, rules, every validation message, the contrast pairs checked on import, versioning and a full example."
tags: [architecture, themes, import, export, format, validation]
generated: { by: claude-code/claude-fable-5-2, at: 2026-12-12T23:18:00Z }
sources:
  - { id: themes, resource: ../../themes.js, title: themes.js }
  - { id: schema, resource: ../../themes/spinwheel-theme.schema.json, title: JSON Schema for theme files }
  - { id: example, resource: ../../themes/example.json, title: Example theme file }
  - { id: tests, resource: ../../tests.js, title: tests.js }
  - { id: session, resource: "owner brief in session project-spinwheel-9 (2026-12-12)", title: Theme import and export brief }
---

# What it is

One small JSON object per theme. **Export theme** in the theme picker writes
it (`spinwheel-theme-<name>.json`), **Import theme…** reads it. The owner
asked for one predefined format, written down, with validation against
exactly that; this page is that definition.[^session] The user-facing
version is "Make your own theme" in the README.

The validator is `parseThemeFile` in `themes.js`, the single source of
truth; the stored themes are checked with the same core (`readTheme`) on
every load ([storage](/architecture/storage.md)).[^themes]

# Schema

```json
{
  "format": "spinwheel-theme",
  "version": 1,
  "name": "Night Garden",
  "colors": { "page": "#14201B", "…": "all 19 tokens" },
  "paints": ["#E8674A", "#F2B84B", "#4DB6A0", "#6FA3E0", "#C58BD6", "#9BC75B"]
}
```

| Field | Type | Rule |
|---|---|---|
| `format` | string | Exactly `"spinwheel-theme"` |
| `version` | integer | Exactly `1`. Higher: refused. See Versioning |
| `name` | string | 1 to 40 characters after trimming (counted as code points, so an emoji is one). No control characters (U+0000–001F, U+007F–009F), no line or paragraph separator, no half surrogate pair |
| `colors` | object | **All 19** tokens, each `#RRGGBB`. Order doesn't matter |
| `paints` | array | **Exactly 6** colours, each `#RRGGBB`, in wheel order |
| `$schema` | string | Optional. For editors; the app ignores it without a note |

The file carries **no id**: the app creates one (`custom-` + 8 random
characters) on import.

The 19 tokens, in the order Export writes them: `page`, `glow`, `panel`,
`panelRaised`, `text`, `muted`, `faint`, `accent`, `card`, `ink`,
`field`, `ticketField`, `error`, `cardError`, `stampYes`, `stampNo`,
`shadow`, `backdrop`, `bulbOff`. What each one colours:
[visual design](/features/visual-design.md#tokens) and the README table.

# Rules

- **Colours are `#RRGGBB` only**: `#` and six hex digits, either case, no
  spaces. No 3-digit form, no alpha (`#RRGGBBAA`), no names (`red`), no
  CSS functions (`rgb()`, `var()`, `url()`). Kept as written, not
  re-cased.
- **Size**: at most **16 KB** (16,384 bytes, UTF-8). Checked on the file's
  size before it is read, and again on the text before `JSON.parse`.
- A **BOM** at the start is stripped.
- **Unknown keys are ignored**, at the top level and inside `colors`, and
  each one is named in a note shown with the result ("… was ignored"), with
  "Did you mean …?" when it is within two edits of a key that is missing.
  So a typo shows up twice: the real key is missing (a problem) and the
  mistyped one was ignored (a note). The JSON Schema is stricter on purpose
  (`additionalProperties: false`), so an editor underlines the typo.
- **Duplicate keys**: JSON.parse keeps the last one; this can't be detected.
- **Low contrast is not a validation problem.** A valid file imports; see
  Contrast below.
- **Never throws, never shows a raw exception.** Every problem is collected
  and returned at once, except: an unreadable file (size, empty, not JSON,
  not an object, a workspace backup) and a newer `version` each stop with
  that one message, because nothing else can be judged.

# Validation messages

`parseThemeFile(text)` returns `{ ok, theme, problems, notes }`. `theme` is
`{ name, <19 tokens>, paints }` or `null`. Values are quoted “like this”,
cut after 30 characters; a list shows as `a list`, an object as `an object`.

| When | Message |
|---|---|
| Text is not a string | The file could not be read as text. |
| Over 16 KB | The file is *N* KB. A theme file can be at most 16 KB. |
| Empty or only spaces | The file is empty. |
| Not JSON | The file is not valid JSON (near line *L*, column *C*). Look for a missing or extra comma, quote or bracket. *(the position only when the browser gives one)* |
| Not an object | A theme file must be one JSON object in curly brackets: { … }. |
| A workspace backup | This is a spinwheel backup, not a theme file. Import it with “Import…” under Backup & import. |
| `format` missing | format is missing. It must be "spinwheel-theme". |
| `format` wrong | format: “*x*” must be "spinwheel-theme". |
| `version` missing | version is missing. It must be 1. |
| `version` not a whole number ≥ 1 | version: *x* must be the number 1. |
| `version` higher | version: this file is version *N*, but this app reads version 1 only. Update the app, or export a theme here to get a file it can read. |
| `name` missing | name is missing. |
| `name` not a string | name must be text in quotes, found *x*. |
| `name` empty after trimming | name is empty. Give the theme a name of 1 to 40 characters. |
| `name` too long | name is *N* characters long. The most is 40. |
| `name` has a control character | name contains a character that can’t be shown, such as a line break or a tab. |
| `colors` missing | colors is missing. It must hold the 19 colours. |
| `colors` not an object | colors must be an object in curly brackets: { "page": "#1F1A3D", … }. |
| A token missing | colors.*token* is missing. |
| A token not `#RRGGBB` | colors.*token*: “*x*” is not a 6-digit hex colour like #FFD166. |
| `paints` missing | paints is missing. It must be a list of 6 colours. |
| `paints` not an array | paints must be a list in square brackets: [ "#EF5B3E", … ]. |
| Wrong number of paints | paints needs 6 colours, found *N*. |
| A paint not `#RRGGBB` | paints, colour *N*: “*x*” is not a 6-digit hex colour like #FFD166. |
| Note: unknown top-level key | “*key*” is not part of the format and was ignored. |
| Note: unknown key in `colors` | “*key*” in colors is not part of the format and was ignored. Did you mean “*token*”? *(the hint only for a near miss)* |

Problems come in file order: format, version, name, the tokens in the
order above, paints. Before parsing, the app itself can add
"The file could not be read." (the browser failed to read it).

# Contrast pairs checked on import

Built-in themes must pass these in `tests.js`; an imported theme is run
through the same list (`contrastPairs` in `themes.js`, 31 pairs) and the
ones below the minimum are shown as "*pair*: *ratio*:1, needs *min*:1",
worst first, ratio rounded **down** to two places. The user chooses
**Import anyway** or **Cancel**; nothing is blocked.[^themes]

| Pair | Minimum |
|---|---|
| `text` on `page`, `glow`, `panel`, `panelRaised` | 4.5:1 |
| `muted`, `faint`, `accent` on `page`, `glow`, `panel` (9 pairs) | 4.5:1 |
| `accent` on `panelRaised` (border of the Undo notice) | 3:1 |
| `ink` on `accent`, `card`, `field`, `ticketField` | 4.5:1 |
| `ink` at 70 % on `card` (secondary text on a ticket) | 4.5:1 |
| `ink` on each of the 6 `paints` (slice labels) | 4.5:1 |
| `cardError` on `card`, `field`, `ticketField` | 4.5:1 |
| `stampYes`, `stampNo` on `card` (large bold text) | 3:1 |
| `error` on `panel` (invalid border) | 3:1 |

The maths (`contrast`, WCAG 2 relative luminance) moved from `tests.js`
into `themes.js` so tests and app share one copy.

# Import rules (app)

| Case | What happens |
|---|---|
| Invalid file | Nothing is stored. A dialog lists every problem and note, says what a theme file is, and links to the README section |
| Valid | Added under **Your themes**, selected at once |
| Name equals a built-in's (case-insensitive) | Imported as "*name* copy" (cut to fit 40); the result says so. A built-in name is never taken over |
| Name equals an imported theme's | Dialog: **Replace** (same id and place in the list, new colours), **Keep both** (imported as "*name* 2", "3", …) or Cancel |
| Pairs below AA | Dialog with the pairs: **Import anyway** or **Cancel** |
| Already 20 imported themes | Refused with a message to delete one first; a same-named file can still **Replace** |

Order of the questions: validity, the cap, contrast, then the name clash.
Nothing is stored until the last answer is in.

# Export

`exportThemeFile(theme)`: the five keys in the order of the schema, the
19 tokens in the order above, 2-space indent, a final newline, no id, no
`$schema`. Works for built-in and imported themes; exporting a built-in is
how a user gets a template, so its mixed colours (`mix()` in `themes.js`)
are written out as plain hex. **Export then import gives an identical
theme** (name, 19 colours, 6 paints; tested for all seven built-ins, and a
second export is byte-identical).

File name: `spinwheel-theme-` + the name in lower case, accents removed,
anything but a–z and 0–9 turned into `-` + `.json` (`themeFileName`); a
name with nothing left gives `spinwheel-theme-theme.json`.

# Versioning

- When tokens are added later, `version` goes up, and **a version-1 file
  must still import**: the new token is derived from ones the old file has
  (in `readTheme`), never asked of the user.
- A file with a **higher** version than the app knows is refused with the
  message above; nothing else about it is judged.
- **Format doc (this page), schema, example and validator change together.**
  `tests.js` fails when they drift: the schema's required colours,
  properties, paint count, name length and colour pattern against
  `TOKENS`, `PAINT_COUNT`, `MAX_THEME_NAME` and `HEX`; the example against
  the schema and the validator; and about 65 bent files on which schema
  and validator must agree.[^tests]

# Safety

Theme files are untrusted input.

- `JSON.parse` only; the size cap is enforced before it.
- Only own properties named in `TOKENS` are read (`hasOwnProperty`), and
  the result is built as a fresh object with only known keys, so
  `__proto__`, `constructor` and inherited keys are never followed.
- Only strings matching `/^#[0-9a-f]{6}$/i` reach a CSS variable, a swatch
  or the canvas.
- The name reaches the page through `textContent` and `setAttribute` only.
  It is also written into the CSS variable `--theme-name` (shown before
  `app.js` runs): `cssString` escapes quotes and backslashes and writes
  anything unprintable as a code point, so it can't leave the string.
- Stored themes get the same checks again on every load.

# Schema and example files

- `themes/spinwheel-theme.schema.json`: JSON Schema (draft 2020-12) with a
  description per token, for checking and autocomplete in an editor.[^schema]
  Stricter than the app in two places: unknown keys are errors, and
  `name` is checked untrimmed.
- `themes/example.json`: "Night Garden", a complete theme that passes
  every contrast pair.[^example] It has a `$schema` line pointing at the
  schema beside it.

```json
{
  "$schema": "./spinwheel-theme.schema.json",
  "format": "spinwheel-theme",
  "version": 1,
  "name": "Night Garden",
  "colors": {
    "page": "#14201B",
    "glow": "#1B2B24",
    "panel": "#22352C",
    "panelRaised": "#2D4439",
    "text": "#EAF2E3",
    "muted": "#B5C9B8",
    "faint": "#93AB98",
    "accent": "#F2B84B",
    "card": "#F1EBD8",
    "ink": "#15241D",
    "field": "#FBF7EA",
    "ticketField": "#FFFFFF",
    "error": "#F0714F",
    "cardError": "#A8321A",
    "stampYes": "#1E7D5A",
    "stampNo": "#C7402A",
    "shadow": "#08100C",
    "backdrop": "#0C1611",
    "bulbOff": "#4F5A45"
  },
  "paints": ["#E8674A", "#F2B84B", "#4DB6A0", "#6FA3E0", "#C58BD6", "#9BC75B"]
}
```

[^themes]: themes.js
[^schema]: JSON Schema for theme files
[^example]: Example theme file
[^tests]: tests.js
[^session]: Theme import and export brief
