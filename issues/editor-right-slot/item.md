---
created: 2026-12-12
updated: 2026-12-12
type: feature
reporter: jari
status: done
priority: normal
lane: unlaned
preparation: ready
closed: 2026-12-12
commits:
- hash: da5e27783
  summary: Use the path bar for workspace file navigation and creation
- hash: b52d8b6c8
  summary: Keep path toggles and compact editor journeys working
---

# Editor in the right-side slot with path navigation (Yksi paikka + Polku)

Build `proto-editor-right-panel` as decided by Jari 12.12.2026: round 1 direction 2 **Yksi paikka** (the editor is the right-side slot's one resident like a view; a new resident replaces it and "Takaisin: …" returns; the editor opens wider) and round 2 direction 3 **Polku** (no permanent file tree; the file's path in the editor bar, each segment opens that folder's files, folders open in the list, an up row, "Uusi tiedosto tähän kansioon" at the end). Rounds: `design-system/prototypes/rounds/2026-12-12-editori-oikealle-1` and `-2`; results and the unverified assumptions (hiding VS Code's own explorer, the host file list) in `issues/proto-editor-right-panel/result.md`.

## Done criteria
- The editor opens on the right in the one slot for both CodeMirror and VS Code, desktop and phone, replacing the left-side editor split; Takaisin works between editor and view.
- The Polku navigation works for opening, switching and creating files; VS Code's own explorer is hidden where Habitat shows Polku.
- Browser specs for open-from-conversation, switch file, new file, replace and return, phone; web unit suite green. Split into several landings if needed (slot model, editor move, Polku, phone).

Delivery and verification for both parts are recorded in [result.md](result.md).
