---
type: Playbook
title: Git and PRs
description: Branch naming, commit style and PR history for the spinwheel repo, including the stacked-PR mistake to avoid.
tags: [workflow, git, github]
generated: { by: claude-code/claude-fable-5-2, at: 2026-12-12T23:20:00Z }
sources:
  - { id: gh, resource: "https://github.com/Arskan17/project-spinwheel/pulls?q=is%3Apr", title: Pull requests }
---

# Conventions

- Default branch `main`; GitHub Pages deploys from it.
- Work happens in Orchestrator worktrees on `ao/<session>/root`; PR branches are
  siblings like `ao/project-spinwheel-5/sections`.
- Conventional commits (`feat:`, `fix:`, `docs:`), small and focused;
  usually logic + tests, then UI, then docs.
- The README is the user-facing doc: update it with every feature.
- Push and open PRs only when the owner asks.

# PR history[^gh]

| PR | Branch | What | Merged (UTC) |
|---|---|---|---|
| #1 | ao/project-spinwheel-3/spinwheel-app | Wheel, pile, storage | 2026-11-21 10:13 |
| #2 | ao/project-spinwheel-2/import-export | Export/import, name lists | 2026-11-22 07:59 |
| #3 | ao/project-spinwheel-3/swipe-mode | Swipe mode | 2026-11-23 22:04 |
| #4 | ao/project-spinwheel-4/chrome-extension | Chrome extension | 2026-11-26 18:18 |
| #5 | ao/project-spinwheel-4/chrome-sync | Chrome sync, **into #4's branch, not main** | 2026-11-26 18:19 |
| #6 | ao/project-spinwheel-5/sections | Sections, each with its own wheel and tickets | 2026-11-28 06:30 |
| #7 | ao/project-spinwheel-5/okf-knowledge | This OKF knowledge bundle | 2026-11-28 06:31 |
| #8 | ao/project-spinwheel-6/edit-items | [Editing names](/features/editing-names.md) in place | 2026-12-01 09:53 |
| #9 | ao/project-spinwheel-7/extension-sync | 32-item cap, [extension sync](/features/chrome-sync.md), 7-section cap, import dialogs | 2026-12-06 04:51 |
| #10 | ao/project-spinwheel-7/clear-done | Clear done, per-ticket ✕ and a 10 s Undo ([tickets](/features/spin-and-swipe.md)) | 2026-12-06 23:34 |
| #11 | ao/theme-picker/theme-picker | [Colour themes](/features/visual-design.md) and the theme picker | 2026-12-11 22:55 |
| – | ao/theme-import-export/theme-files | [Theme files](/architecture/theme-file-format.md): import, export and delete of themes | local only, not pushed (owner hasn't asked for a PR) |

# Lesson: stacked PRs

Merging the parent PR first and then the child leaves the child on a dead
branch (what happened to #5, see [Chrome sync](/features/chrome-sync.md)).
Merge the child into the parent first, or retarget the child to `main`
before merging. Check with `git branch -r --contains <merge-sha>`.

[^gh]: Pull requests
