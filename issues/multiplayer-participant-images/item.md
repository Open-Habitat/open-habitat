---
created: 2026-12-07
updated: 2026-12-22
type: feature
status: open
priority: normal
related: ['@multiplayer-own-conversation-kind']
provenance: maintainer
lane: multiplayer
preparation: ready
---

# Let multiplayer participants attach screenshots

## Description

Observed: a joined participant who did not start the multiplayer conversation could not attach a screenshot. The current participant composer was deliberately text-only (multiplayer-browser/result.md). Prepare a narrow change for explicitly attached or pasted images in the shared conversation; do not extend tool permissions or access to anyone’s files. Start with screenshots; general file attachments are out of scope.

## Decisions

### 2026-12-22T12:47:28Z · @conductor

Jari 22.12.2026: participants attach exactly as in any other conversation (same composer controls and chips, no special warnings). Next action: implement.

## Comments

### 2026-12-22T12:49:07Z · @conductor

Conductor 22.12.2026: guest images travel with the membership-gated participant Send and live in the attributed Pi message history; the owner's account-wide attachment store stays closed to guests. Same composer controls for the person.
