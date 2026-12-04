# project-spinwheel

A spinning wheel of your projects. Add projects, spin, and the wheel picks
what you work on next. When you confirm a pick it leaves the wheel and becomes
a ticket in **Working on & done**, where you can tick it off or put it back.

Everything is saved in your browser (localStorage). It stays on that browser
and device, and clearing the site's data wipes it.

## Sections

Keep separate wheels for separate parts of life: Work, Home, Side quests…
Each section has its own wheel, its own swipe deck and its own **Working on &
done** tickets.

- The sections are listed on the left (on narrow screens and in the Chrome
  side panel, as a row of pills above the wheel). Click one to jump to it.
- **+ New section** creates one and switches to it.
- **Rename** and **Delete** next to the section's title act on the section
  you're in. Deleting takes its projects and tickets with it, and the last
  section can't be deleted.

If you used the app before sections existed, your projects and tickets are in
a section called **My projects**.

## Limits: 32 per list

Each section holds at most **32 projects on the wheel** and **32 tickets in
Working on & done**. The two lists count separately, and every section has
its own.

- When the wheel is full, **Add** and **Back to wheel** say so; remove a
  project to make room.
- When Working on & done is full, a note above the wheel says so and
  spinning or swiping right won't pick. Put tickets back on the wheel (and
  remove them there if you're finished with them) to make room.
- **Merge** and name-list imports that would push any list over 32 are
  refused as a whole. The message names each section and list that wouldn't
  fit, and nothing is changed or left out silently.
- Data from before the limit that already has more than 32 is kept as it is,
  including through **Replace** and a first import into an empty app. You
  just can't add to that list until it's under 32 again.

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
    - **Replace** swaps all your sections for the ones in the file.
  - **An older backup from before sections.** Merge and Replace then apply
    only to the section you're in; the others stay as they are.
  - **A list of names (`.txt` or `.csv`).** Each line becomes a project on the
    wheel of the section you're in, with the same rules as typing it in:
    trimmed, at most 60 characters, no duplicates.
    - A `.txt` uses the whole line, commas included.
    - A `.csv` uses the first column. Comma, semicolon and tab delimiters and
      quoted values all work, and a header row named `Name`, `Project` or
      `Projekt` is skipped.

## Use it as a Chrome extension

The same files are also a Chrome extension (Chrome 116 or newer) that opens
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
Removing the extension deletes its data, so export first.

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

The logic in `logic.js` (list changes, sections, storage, spin maths, swipe deck) has tests in
`tests.js`. Either:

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
| `style.css` | Look and layout |
| `app.js` | Sections, wheel drawing, spin animation, swipe deck, buttons, saving, export and import |
| `logic.js` | Pure state and sections, spin maths, swipe-deck shuffling and backup/name-list parsing, no DOM |
| `tests.js`, `tests.html` | Tests for `logic.js` |
| `manifest.json` | Chrome extension manifest (side panel) |
| `background.js` | Extension service worker: the toolbar icon opens the side panel |
| `icons/` | Wheel icon as SVG, plus the PNG sizes the extension needs |
| `fonts/` | Bundled Bricolage Grotesque and its license (`OFL.txt`) |
| `knowledge/` | Notes for developers and AI sessions: architecture, decisions, workflows, history ([OKF v0.2](https://github.com/GoogleCloudPlatform/knowledge-catalog/tree/main/okf)). Start at `knowledge/index.md` |
| `CLAUDE.md` | Tells Claude Code sessions to read and update `knowledge/` |
