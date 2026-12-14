---
type: Roadmap
title: Roadmap
description: Future work the owner has named or deferred, with the reasons and tradeoffs already known.
tags: [roadmap, future]
generated: { by: claude-code/claude-fable-5-2, at: 2026-12-12T23:20:00Z }
sources:
  - { id: owner, resource: "owner follow-ups in session project-spinwheel-7 (2026-12-04 and 2026-12-05)", title: Owner follow-ups }
  - { id: themes, resource: "owner brief in session project-spinwheel-8 (2026-12-10)", title: Theme picker brief }
  - { id: files, resource: "owner brief in session project-spinwheel-9 (2026-12-12)", title: Theme import and export brief }
---

Nothing here is scheduled; it records what's known so it isn't rediscovered.

# More than 7 sections

Sections are capped at 7 (2026-12-05) because browser sync allows 512
entries and each section can need 65 (1 + 32 + 32).[^owner] Allowing 8+ needs
a different [sync layout](/features/chrome-sync.md), e.g. one entry per
section holding its lists (fits ~13 full sections by bytes). Tradeoff:
same-section edits on two computers become last-write-wins per section, so
a pick on one computer and a tick on the other could lose a project.

# Choosing items one by one on import

Import what fits (2026-12-05) takes new items in file order until each list
holds 32. A later version could let the user tick which items to bring in.[^owner]

# Spin/Swipe mode in sync

Deferred owner decision (2026-12-04): mode stays per computer for now; the
owner will revisit. See [decisions](/decisions.md).

# Theme in sync

Same status as mode sync above (2026-12-10): the colour theme is per
computer (`spinwheel:theme` in localStorage) and not synced, so the
extension can look different on each computer.[^themes] If the mode ever
moves into synced storage, decide the theme at the same time. See
[storage](/architecture/storage.md).

# Custom themes: what step 1 left out

Step 1 (2026-12-13) is import and export of
[theme files](/architecture/theme-file-format.md). Deliberately not in it:[^files]

- **An in-app theme editor.** Idea on the table: ask for about 8 colours
  (page, panel, text, accent, card, ink and a couple of paints) and derive
  the other tokens, with the contrast pairs checked live. Until then a
  theme is made by exporting one and editing the file.
- **Imported themes in the workspace backup and in sync.** They live per
  computer in `spinwheel:custom-themes`. Putting them in a backup changes
  the [backup format](/architecture/backup-format.md); putting them in
  `chrome.storage.sync` costs entries from the 512 that cap the sections
  (20 stored themes are about 10 KB, over the 8 KB per-entry limit, so it
  would be one entry per theme: up to 20 more, where 7 full sections
  already need 455 of the 512). Decide together with "Theme in sync" above: a synced choice of
  an unsynced imported theme would point at nothing on the other computer.
- **Importing Base16 scheme files** (16 colours, `base00`–`base0F`, YAML
  or JSON). Needs a mapping from 16 slots to the 19 tokens and 6 paints,
  and Base16 palettes rarely have a light "paper" plus a dark enough ink,
  so the contrast warning would fire often.

Also open: more than 20 imported themes; exporting all of them at once;
renaming an imported theme in the app (today: edit the file, import,
Replace).

# Light theme variants

The first seven themes are all dark (2026-12-10). Light variants were
left out on purpose: Catppuccin Latte, Tokyo Night Day, Dracula's Alucard,
Nord's Snow Storm as a background, Gruvbox Light, Rosé Pine Dawn.[^themes]
Known work: `color-scheme: dark` is fixed in `style.css` and would have to
follow the theme (form controls, scrollbars); the "paper ticket on a dark
page" contrast flips, so tickets need another way to stand out; shadows
and the dialog backdrop were tuned for dark pages. The tokens themselves
should carry over; the AA test in `tests.js` will say where they don't.
More dark palettes are just a new entry in `themes.js`
([how to add one](/features/visual-design.md#adding-a-theme)).

# Brave sync via an unlisted Chrome Web Store listing

If Brave Sync doesn't carry data for the unpacked extension, publishing it
as an unlisted Web Store item may help; see the Brave risk in
[extension sync](/features/chrome-sync.md#brave-risk).

[^owner]: Owner follow-ups
[^themes]: Theme picker brief
[^files]: Theme import and export brief
