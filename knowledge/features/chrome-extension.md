---
type: Feature
title: Chrome extension
description: The same files load as a Manifest V3 Chrome extension that opens the spinwheel in the side panel.
tags: [feature, chrome, extension]
generated: { by: claude-code/claude-fable-5-2, at: 2026-12-12T23:20:00Z }
sources:
  - { id: manifest, resource: ../../manifest.json, title: manifest.json }
  - { id: readme, resource: ../../README.md, title: README }
---

# How it works

- `manifest.json`: MV3, Chrome 122+ (116 until 2026-12-10; themed dialog
  backdrops need 122), `side_panel.default_path: index.html`,
  permissions `sidePanel` and `storage` (for sync), version 1.3.0 (1.2.0 until
  2026-12-13; theme import and export), and a
  `key` that pins the ID to `eenecdadhengejemgbbkajeogdehcfbo` (since
  2026-12-04, see [extension sync](/features/chrome-sync.md)).[^manifest]
- `background.js`: clicking the toolbar icon opens the side panel
  (`setPanelBehavior({ openPanelOnActionClick: true })`). The website never loads it.
- In the panel (`chrome-extension:` protocol, no `?view=tab`) an **Open in
  full tab ↗** link appears; the tab opens `index.html?view=tab`.
- Panel and tab share localStorage and stay in step via the `storage` event
  and `chrome.storage.onChanged`.
- Theme import and export (2026-12-13) use a hidden file input and a
  download link, like the backup, and need no new permission. Imported
  themes are in the extension's own localStorage, not in sync. Checked
  under the MV3 page policy on the web server; the real side panel is a
  manual check.
- Owner uses **Brave**: `brave://extensions`, same Load unpacked. If the
  side panel doesn't open, use
  `chrome-extension://eenecdadhengejemgbbkajeogdehcfbo/index.html?view=tab`.

# Install (owner's steps)

`chrome://extensions` → Developer mode → **Load unpacked** → pick the repo
folder → pin it. After pulling changes, click reload on the extension card.[^readme]

# Gotchas

- Extension data is separate from the website and is deleted with the
  extension on that computer: export first.
- Adding the `key` changed the ID once; the owner's old install needs
  Export → remove → Load unpacked → Import (README, "Moving to the syncing
  version").
- The side panel is narrow (~360–400 px), so test layouts at that width.
- Unpacked extensions get an ID from their folder path unless the manifest
  has a `key`; sync shares data by ID, hence the key.

[^manifest]: manifest.json
[^readme]: README
