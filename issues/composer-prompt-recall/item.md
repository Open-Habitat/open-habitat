---
created: 2026-12-12
updated: 2026-12-12
type: feature
reporter: jari
status: done
priority: normal
related: ['@pi-feature-parity']
preparation: ready
provenance: chat
source_ref: chat:2026-12-12/pi-parity-picks
lane: unlaned
closed: 2026-12-12
---

# Recall my earlier messages with the up arrow in the composer

From `pi-feature-parity` (research.md, keyboard actions): Pi recalls earlier prompts with the up/down keys at the editor's edges; Habitat's composer has no recall, so resending a request with a small change means copying it by hand.

Maintainer 12.12.2026: implement. Next action: in the composer, Up at the start of an empty or untouched field recalls this conversation's own earlier messages (newest first), Down goes forward and back to the unsent draft, which is never lost; ordinary multiline cursor movement is not intercepted; no new store (read the conversation's own messages).

## Acceptance Criteria

- [x] Up and Down browse only the conversation's own loaded prompts, without replacing the draft.
- [x] Editing ends recall; multiline navigation and open menus keep their keys.
- [x] Unit and browser checks cover draft return and unchanged touch-only phone behavior.
