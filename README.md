# project-spinwheel

A spinning wheel of your projects. Add projects, spin, and the wheel picks
what you work on next. When you confirm a pick it leaves the wheel and becomes
a ticket in **Working on & done**, where you can tick it off or put it back.

Everything is saved in your browser (localStorage). On the website it stays
on that browser and device, and clearing the site's data wipes it. The
browser extension also syncs between your computers, see
[Sync between computers](#sync-between-computers-extension-only).

## Sections

Keep separate wheels for separate parts of life: Work, Home, Side quests…
Each section has its own wheel, its own swipe deck and its own **Working on &
done** tickets.

- The sections are listed on the left (on narrow screens and in the Chrome
  side panel, as a row of pills above the wheel). Click one to jump to it.
- **+ New section** creates one and switches to it. You can have up to
  **7 sections**; at 7 the button is greyed out and says so.
- **Rename** and **Delete** next to the section's title act on the section
  you're in. Deleting takes its projects and tickets with it, and the last
  section can't be deleted.

If you used the app before sections existed, your projects and tickets are in
a section called **My projects**.

## Limits: 7 sections, 32 per list

You can have up to **7 sections**, and each section holds at most **32
projects on the wheel** and **32 tickets in Working on & done**. The two
lists count separately, and every section has its own. The same limits apply
on the website and in the extension; they're what browser sync can hold
(see [Limits](#limits) under sync).

- At 7 sections, **+ New section** is greyed out with a note. Delete a
  section to make room.

- When the wheel is full, **Add** and **Back to wheel** say so; remove a
  project to make room.
- When Working on & done is full, a note above the wheel says so and
  spinning or swiping right won't pick. **Clear done** tickets, delete one
  with **✕**, or put one back on the wheel to make room.
- If a **Merge** or a name list would push a list over 32, the app says which
  section and list, and offers:
  - **Import what fits**: new projects are added until each list holds 32;
    the rest is left out and listed afterwards, by section and list, with a
    **Copy list** button. Projects that are already there don't count.
  - **Cancel**: nothing changes.
- If a **Merge** would take you past 7 sections, you choose where each
  section in the file goes (see [Backup and import](#backup-and-import)).
- Data from before the limits with more than 7 sections or more than 32 in a
  list is kept as it is, including through **Replace** and a first import
  into an empty app. You just can't add to it until it's under the limit
  again.

## Fix a typo

Every project can be renamed where it is, on the wheel or as a ticket:

- On the wheel, click **✎** next to the name (or double-click the name).
- On a ticket, click **Edit** next to the pick date (or double-click the name).

The name turns into a text box. **Enter** saves, **Esc** cancels, and
clicking or tabbing away also saves. The same rules apply as when adding: at
most 60 characters, not empty, and no two projects on a wheel with the same
name. A ticket keeps its done tick and pick date.

## Spin or swipe

The switch above the wheel picks how you choose:

- **Spin** spins the wheel, as above.
- **Swipe** deals your projects one card at a time in random order. Swipe
  right (or press →, or **Work on this**) and it becomes a ticket, same as
  confirming a spin. Swipe left (or press ←, or **Skip**) and the next card
  comes up. Once you've skipped every card the deck reshuffles and keeps
  going, and the card you just skipped never comes straight back. Projects
  you add mid-round join at the next shuffle.

The app remembers which mode you used last.

## Themes

The **Theme** button at the top changes the colours. There are seven
palettes, all dark:

- **Ticket Booth**, the original look and the default
- **Catppuccin Mocha**, **Tokyo Night**, **Dracula**, **Nord**,
  **Gruvbox Dark** and **Rosé Pine**, in each project's published colours

Each row in the list shows a few of the theme's colours. A click (or the
arrow keys, once the list is open) changes the whole page at once,
including the wheel; Escape closes the list. Tickets stay light "paper" in
every theme, and every theme is checked for readable contrast (WCAG AA).

The theme is remembered **per computer**, like Spin or Swipe: it is not
part of your projects, a backup file or the extension's sync. If the side
panel and a full tab are both open, changing it in one changes the other.

At the bottom of the list, **Export theme** saves the chosen theme as a
small file and **Import theme…** adds a theme from such a file. Imported
themes appear under **Your themes**; the ✕ beside one deletes it (or press
Delete on it), with **Undo** for 10 seconds (the button, or Ctrl+Z).
Deleting the theme in use switches back to Ticket Booth. The built-in
seven can't be deleted. See the next section for how to make one.

## Make your own theme

A theme is a small text file: a name, 19 colours and 6 wheel colours. You
don't write it from scratch.

1. **Get a template.** Open the **Theme** list, pick the theme closest to
   what you want, and press **Export theme**. You get a file such as
   `spinwheel-theme-nord.json`.
2. **Edit it** in any text editor (Notepad, TextEdit in plain-text mode,
   VS Code). Change `"name"` and the colours you want. Keep every line: all
   19 colours and all 6 wheel colours are needed.
3. **Import it.** Open the **Theme** list, press **Import theme…** and
   choose your file. It appears under **Your themes** and is switched on
   at once. To change it later, edit the file and import it again; the app
   asks whether to **Replace** the old one or **Keep both**.

The file looks like this (`themes/example.json`; the `$schema` line is
optional and an exported file doesn't have it):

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

### The rules

- A colour is `#` and **six** hex digits, like `#FFD166`. No short form
  (`#FD6`), no see-through colours (`#FFD16680`), no names (`gold`), no
  `rgb(…)`. A colour picker in any drawing program or search engine gives
  you this form.
- `"format"` stays `"spinwheel-theme"` and `"version"` stays `1`.
- `"name"` is 1 to 40 characters. The seven built-in names are taken: a
  file called "Nord" comes in as "Nord copy".
- All 19 colours under `"colors"`, exactly 6 under `"paints"`.
- The file can be at most 16 KB (a real one is under 1 KB).
- Anything else in the file is ignored, and the app tells you what it
  ignored, so a misspelt colour name gets noticed.
- You can keep up to 20 imported themes.

If something is wrong, nothing is imported and a dialog lists **every**
problem at once, for example "colors.accent: “#ff0” is not a 6-digit hex
colour like #FFD166." or "paints needs 6 colours, found 5.".

### What each colour does

| Name | What it colours on screen |
|---|---|
| `page` | The page background. Also the lines between wheel slices and the hole punched in a done ticket |
| `glow` | A soft light at the top of the page. Make it a little lighter than `page` |
| `panel` | Text boxes, the section pills, the frame of the wheel, the theme list |
| `panelRaised` | A pill or row under the mouse, the Undo notice, the empty wheel |
| `text` | Normal text on the page |
| `muted` | Quieter text on the page; thin lines and dashed borders come from it |
| `faint` | Hint text in empty boxes and greyed-out buttons |
| `accent` | The one bright colour: pointer, lit bulbs, the Spin hub, the focus ring, main buttons, the open section |
| `card` | The "paper": tickets, the swipe card, dialogs. Keep it light |
| `ink` | Text on the paper, on the accent colour and on the wheel slices. Keep it dark |
| `field` | Text boxes inside dialogs |
| `ticketField` | The text box when you rename a ticket |
| `error` | The border of a text box with a mistake |
| `cardError` | Error text on the paper. A dark red works |
| `stampYes`, `stampNo` | The "Yes!" and "Nope" stamps on the swipe card |
| `shadow` | Shadows. Darker than `page` |
| `backdrop` | The dimmed page behind an open dialog |
| `bulbOff` | A bulb on the wheel frame that isn't lit |
| `paints` (6) | The wheel slices, in order, and the dots in the list. Project names are written on them in `ink`, so don't make them too dark |

The built-in themes are dark pages with light paper tickets. A light page
can be imported too, but parts of the app (scrollbars, some shadows) are
tuned for dark pages.

### The contrast warning

Every built-in theme is checked so that text stays readable (the WCAG AA
standard: a contrast of 4.5 to 1 for text, 3 to 1 for large text and
borders). Your file gets the same check when you import it. If some pairs
fall short, a dialog lists them, for example
"muted on panel: 3.20:1, needs 4.5:1" (the `muted` text colour on the
`panel` background has a contrast of 3.2 and should have 4.5). You can
**Import anyway** and fix it later, or **Cancel**. To fix a pair, make the
two colours more different in brightness.

### For editors that understand JSON Schema

`themes/spinwheel-theme.schema.json` describes the format. Add
`"$schema": "<path or URL of that file>"` as the first line of your theme
and an editor such as VS Code checks the file as you type and suggests
the colour names. The app ignores that line. The exact rules and every
message are in `knowledge/architecture/theme-file-format.md`.

Imported themes stay in this browser on this computer, like the theme
choice itself: they are not in a backup file or the extension's sync. To
take one to another computer, export it here and import the file there.

## Clear done tickets

In **Working on & done**:

- **Clear done (N)** in the header deletes every ticket ticked **Done** in
  the section you're in. It's greyed out while nothing is done.
- **✕** on a ticket deletes just that ticket.

Deleted tickets are gone for good (they don't go back on the wheel), but for
**10 seconds** an **Undo** notice appears above the tickets. **Undo** (or
**Ctrl+Z** / **⌘Z** when you're not typing in a field) puts them back
exactly as they were: same place, same done tick, same pick date.

- Several deletes in the same section within those seconds share one Undo,
  which brings them all back. A delete in another section ends the earlier
  Undo.
- The countdown pauses while the mouse is over the notice or it has
  keyboard focus.
- You can switch sections meanwhile; the notice says which section it's for
  and Undo restores the tickets there. Deleting that section ends the Undo.
- In the extension, the delete reaches your other windows and computers
  straight away, and Undo brings the tickets back there too. Only the window
  you deleted in shows the Undo.

## Backup and import

Under **Backup & import**:

- **Export** downloads `spinwheel-YYYY-MM-DD.json` with everything: every
  section with its wheel and tickets, whether they're done and when they were
  picked. Use it as a backup or to move to another browser or device.
- **Import…** takes one of these kinds of file:
  - **A backup (`.json`).** If the app is empty it loads straight away, with
    all its sections. Otherwise it asks:
    - **Merge** keeps what you have and adds what's new. A section in the file
      joins your section with the same name (or the same section from an
      earlier export); the others come in as new sections. Inside a section it
      skips anything that's already there (same project from an earlier
      export, or a name already on the wheel).
      - If that would make more than 7 sections, a list of the file's
        sections appears with a counter ("5 of 7 sections"). For each one,
        choose **Merge into** one of yours, **Replace** one of yours (it keeps
        its name; its projects and tickets are swapped for the file's), **Add
        as a new section**, or **Skip**. Matching names start as Merge.
        **Import** works once it fits; **Cancel** (or Esc) changes nothing.
      - Lists that would go over 32 offer **Import what fits** or **Cancel**,
        as above.
    - **Replace** swaps all your sections for the ones in the file.
  - **An older backup from before sections.** Merge and Replace then apply
    only to the section you're in; the others stay as they are.
  - **A list of names (`.txt` or `.csv`).** Each line becomes a project on the
    wheel of the section you're in, with the same rules as typing it in:
    trimmed, at most 60 characters, no duplicates. If the wheel would go over
    32, you get **Import what fits** or **Cancel**.
    - A `.txt` uses the whole line, commas included.
    - A `.csv` uses the first column. Comma, semicolon and tab delimiters and
      quoted values all work, and a header row named `Name`, `Project` or
      `Projekt` is skipped.

## Use it as a Chrome extension

The same files are also a Chrome extension (Chrome 122 or newer) that opens
in the side panel, so the wheel can stay next to whatever you're working on.

1. Get the repo onto the computer where Chrome runs (clone it or download the
   ZIP and unpack it).
2. Open `chrome://extensions` and switch on **Developer mode** (top right).
3. Click **Load unpacked** and pick the repo folder (the one with
   `manifest.json`).
4. Pin **Project spinwheel** from the puzzle-piece menu. Clicking its icon
   opens the side panel.

**Open in full tab** at the top of the panel opens the big wheel in a tab.
The panel and the tab share the same data and stay in step.

After pulling changes, click the reload arrow on the extension's card in
`chrome://extensions`.

The extension keeps its own data, separate from the website. To bring your
projects over, use **Export** on the website and **Import…** in the extension.
Removing the extension deletes its data on that computer, so export first.

It also runs in **Brave** and other Chromium browsers: use
`brave://extensions` instead of `chrome://extensions`. If clicking the icon
doesn't open a side panel, open
`chrome-extension://eenecdadhengejemgbbkajeogdehcfbo/index.html?view=tab`
in a tab instead.

### Sync between computers (extension only)

In the extension, your sections, projects and tickets are saved on the
computer **and** in the browser's own sync storage (`chrome.storage.sync`),
so they follow you to the other computers where the extension is installed.
There's nothing to sign into in the extension itself. The website doesn't
sync: it keeps its data in that browser only.

What you need:

1. Load the extension unpacked on each computer, as above. Browsers don't
   copy unpacked extensions to your other computers, but once it's loaded
   there, the data comes across. The manifest pins the extension's ID
   (`eenecdadhengejemgbbkajeogdehcfbo`), so every copy counts as the same
   extension and shares the same data.
2. Turn on the browser's sync on every computer:
   - **Chrome:** sign in, turn sync on, and under **Settings → You and Google
     → Sync and Google services → Manage what you sync** keep
     **Extensions** ticked.
   - **Brave:** **Settings → Sync**, start a sync chain on one computer and
     join it from the others with the sync code. Then, **on each computer**,
     open **Manage your synced devices** and tick **Extensions** (Brave only
     syncs Bookmarks by default, and the choice isn't shared between
     devices).

Which section is on screen, the Spin/Swipe choice and the
[theme](#themes) stay per computer.

**Brave: known risk.** Brave's sync isn't documented to carry extension
data, and it may not work for this extension. What we found (December 2026):

- Brave Sync has an "Extension settings" data type, which is what this uses,
  and Brave's own tests of it passed in 2020
  ([test plan](https://github.com/brave/qa-resources/issues/172),
  [#4094](https://github.com/brave/brave-browser/issues/4094)).
- Brave staff said in 2021 that "locally installed extensions cannot be
  Synced" ([forum](https://community.brave.app/t/sync-not-syncing-extensions-and-extension-settings/313353)).
  This extension is loaded unpacked, so that may include it.
- Open bug reports: the "Extension settings" type failing with "Backend
  failed to download and configure type"
  ([#46983](https://github.com/brave/brave-browser/issues/46983)), and
  extensions never syncing on a newly added device until **History** (and
  sometimes **Open tabs**) sync is turned off
  ([#38101](https://github.com/brave/brave-browser/issues/38101)).
- Data types have to be ticked on every device
  ([#11777](https://github.com/brave/brave-browser/issues/11777)).

To check: open `brave://sync-internals` and look for **Extension settings**
in the type list; it should be running and its entry count should go up
after a change. If sync doesn't carry the data, everything still works and
saves on each computer; move data with **Export** and **Import…**. A possible
later fix is publishing the extension as an *unlisted* Chrome Web Store
item, so it's no longer a locally installed one.

#### Limits

Browser sync holds about 100 KB and 512 entries per extension. Each section
is one entry and each project or ticket is one more.

| What | Limit |
|---|---|
| Sections | 7 (everywhere, see [Limits](#limits-7-sections-32-per-list)) |
| Projects on one wheel | 32 |
| Tickets in one section | 32 |
| Name length | 60 characters (projects and sections) |
| Everything together | 512 entries: one per section plus one per project or ticket. 7 full sections (32 + 32 each) need 455, so the limits above always fit; only older data with more than 7 sections can go over |
| Size | About 100 KB. With long names in non-Latin scripts (e.g. 60 Chinese characters each) that's about 5 full sections |

If a change doesn't fit, or the browser refuses it (it allows about 120
changes a minute), a **Not synced** message appears at the top. Everything
is still saved on that computer, nothing is thrown away, and it syncs again
once there's room (remove old tickets or a section) or a minute has passed.

#### Changes on two computers at once

Usually a change shows up on your other computers within seconds. If two
computers change things before they've caught up with each other (one was
offline, say):

- **Different projects or sections:** both changes are kept.
- **The same project** (renamed on both, or ticked done on one and put back
  on the wheel on the other): the change saved last wins, everywhere. A
  project is never lost between the wheel and the tickets.
- **The same section renamed on both:** the name saved last wins.
- **New sections with the same name on both:** both are kept; one is shown
  as "Name 2".
- **The same project name added on both:** it shows once.
- **A section deleted on one while the other changed projects in it:** the
  changed projects come back in a section called **Restored section**
  (rename or delete it). Projects that weren't touched stay deleted.
- **Order:** new projects go to the end of the wheel; if two computers add
  at the same moment, both see the same order. Tickets are always newest
  first. There's no manual reordering.
- A change that arrives while the wheel spins or a card flies is applied
  once you've closed the result.

#### Moving to the syncing version

The syncing version has a fixed extension ID. Your current install has a
different one, so the browser treats the new version as a different
extension and can't see the old data. Bring it across **once**:

1. **In the current extension, click Export.** A file
   `spinwheel-YYYY-MM-DD.json` is downloaded. Check it's there and not
   empty. Do this on every computer that has data you want to keep.
2. **Update the folder** (`git pull`, or download and unpack the new ZIP).
3. Open `brave://extensions` (or `chrome://extensions`). **Remove** the old
   Project spinwheel card (this deletes the old data, so only after step 1),
   then click **Load unpacked** and pick the folder again. Check the card
   shows the ID `eenecdadhengejemgbbkajeogdehcfbo`. Pin it again.
4. On **one** computer, open the extension and click **Import…** with the
   file from step 1. In an empty app it loads straight away.
5. On your other computers, do steps 2–3, turn on sync (see above), and
   **wait** for the data to appear before importing anything. If one of
   them had its own data, import its file there with **Merge**: sections
   with the same name are joined, nothing is overwritten.

Keep the exported files until you've seen your data on every computer.

## Use it on GitHub Pages

No build step. The site is the files at the repo root.

1. Push to `main`.
2. In the repo on GitHub: **Settings → Pages → Build and deployment →
   Source: Deploy from a branch → Branch: `main` / `(root)` → Save**.
3. After a minute it's live at `https://<user>.github.io/project-spinwheel/`.

## Run it locally

ES modules don't load from `file://`, so serve the folder:

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

## Tests

The logic in `logic.js` (list changes, sections, storage, spin maths, swipe deck) and the
themes in `themes.js` (every theme complete, readable contrast, the theme file
format, its schema and example, imported themes) have tests in `tests.js`. Either:

- open `http://localhost:8000/tests.html`, where the page title shows `PASS <n>`, or
- with Node:

  ```sh
  node --input-type=module -e "globalThis.print = console.log; await import('./tests.js')"
  ```

- on macOS, run them with the built-in JavaScriptCore:

  ```sh
  /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests.js
  ```

## Files

| File | What it does |
|---|---|
| `index.html` | Page markup |
| `style.css` | Look and layout; all colours come from the theme |
| `themes.js` | The colour themes, theme files (import, export, checking) and imported themes. Loaded first, so the saved theme is there before the page is drawn |
| `themes/` | The theme file format as a JSON Schema, and an example theme file |
| `app.js` | Sections, wheel drawing, spin animation, swipe deck, buttons, saving, browser sync (extension), export and import |
| `logic.js` | Pure state and sections, the 32-item cap, sync entries and merging, spin maths, swipe-deck shuffling and backup/name-list parsing, no DOM |
| `tests.js`, `tests.html` | Tests for `logic.js` and `themes.js` |
| `manifest.json` | Extension manifest (side panel, `storage` permission, pinned ID via `key`) |
| `background.js` | Extension service worker: the toolbar icon opens the side panel |
| `icons/` | Wheel icon as SVG, plus the PNG sizes the extension needs |
| `fonts/` | Bundled Bricolage Grotesque and its license (`OFL.txt`) |
| `knowledge/` | Notes for developers and AI sessions: architecture, decisions, workflows, history ([OKF v0.2](https://github.com/GoogleCloudPlatform/knowledge-catalog/tree/main/okf)). Start at `knowledge/index.md` |
| `CLAUDE.md` | Tells Claude Code sessions to read and update `knowledge/` |
