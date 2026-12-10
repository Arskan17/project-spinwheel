---
type: Roadmap
title: Roadmap
description: Future work the owner has named or deferred, with the reasons and tradeoffs already known.
tags: [roadmap, future]
generated: { by: claude-code/claude-fable-5-2, at: 2026-12-10T21:30:00Z }
sources:
  - { id: owner, resource: "owner follow-ups in session project-spinwheel-7 (2026-12-04 and 2026-12-05)", title: Owner follow-ups }
  - { id: themes, resource: "owner brief in session project-spinwheel-8 (2026-12-10)", title: Theme picker brief }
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
