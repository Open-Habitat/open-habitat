---
created: 2026-12-27
updated: 2026-12-27
type: task
reporter: jari
status: done
priority: normal
related: ['@proto-workspace-header-actions']
lane: unlaned
preparation: pending
closed: 2026-12-27
---

# Prototype: the workspace page's top bar without cut texts

On a workspace's own page, the tiles of the top bar cut their labels: "Kalimba · ole…" (the default sound) and "Opus 5.6 · oma …" (the workspace's own model). A text that begins and is not shown helps nobody, and the maintainer does not think these additions are needed at all (27.12.2026). A line saying that multiplayer is not available on this server also appears under the bar, where it lands beside the workspace's description.

## Next action

One prototype round of the workspace page's top bar with genuinely different directions, together with its video. The maintainer chooses.

## Acceptance Criteria

- [ ] No label in the bar is cut at any width from the phone to the desktop, in any of the product's languages, with long workspace, sound and model names.
- [ ] Whether a value is the default or the workspace's own is still possible to find out, where the choice is made.
- [ ] The bar's actions stay as easy to reach as today, and a notice does not collide with the content below.

## Decisions

### 2026-12-27T05:06:56Z · @jari

(via conductor) Jari 27.12.2026, round 1: direction 1, Laatat (against the recommendation, Asetukset). Next action: implement it as workspace-top-bar-tiles.
