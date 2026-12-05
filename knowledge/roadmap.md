---
type: Roadmap
title: Roadmap
description: Future work the owner has named or deferred, with the reasons and tradeoffs already known.
tags: [roadmap, future]
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-05T12:00:00Z }
sources:
  - { id: owner, resource: "owner follow-ups in session project-spinwheel-7 (2026-12-04 and 2026-12-05)", title: Owner follow-ups }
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

# Brave sync via an unlisted Chrome Web Store listing

If Brave Sync doesn't carry data for the unpacked extension, publishing it
as an unlisted Web Store item may help; see the Brave risk in
[extension sync](/features/chrome-sync.md#brave-risk).

# Clear done tickets

There's no ticket delete; a full Working on & done list is cleared with
Back to wheel + ✕. A "clear done tickets" button would make that easier.

[^owner]: Owner follow-ups
