---
created: 2026-12-12
updated: 2026-12-21
type: task
reporter: jari
status: done
priority: normal
lane: unlaned
preparation: pending
closed: 2026-12-12
closed_by: conductor
---

# Prototype: conversation header and narrow column without crowding

Jari 12.12.2026: prototype `header-narrow-crowding` (layout audit findings D2, D3, D6, D7). Direction from Jari: the header's actions drop down (a second row or the composer area) or go into a menu, or similar, so the title, the composer controls and phone touch targets keep their room. Rounds per the prototype workflow; next action is round 1.

## Decisions

### 2026-12-12T06:33:21Z · @jari

(via conductor) Jari 12.12.2026, round 1: direction 4 Lukema (the phone's accepted header at every width: title, and below it the reading row of workspace, Git, context ring and model; Opas, Rinnakkain and Paneeli beside the title in a wide column, in the ⋯ menu below 520 px and on the phone). This round is the specification; implementation is @header-narrow-crowding.

## Resolution

### 2026-12-12T06:33:21Z · @conductor

Jari chose 4 Lukema; implemented by @header-narrow-crowding.

## Comments

### 2026-12-21T21:21:37Z · @audit

Already closed; keep closed. `447469645` (v0.1.16) implemented Lukema from `otsakkeen-ahtaus-1`. `HeaderLayout.tsx` measures the conversation column, not just the window. The two rows and the phone/sub-520 px menu survive in `Navigation.tsx`; the later Sanat choice supersedes only the wider action layout (`64a87560d`).
