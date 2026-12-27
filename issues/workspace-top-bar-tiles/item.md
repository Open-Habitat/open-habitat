---
created: 2026-12-27
updated: 2026-12-27
type: improvement
reporter: jari
status: testing
priority: normal
related: ['@proto-workspace-top-bar']
lane: unlaned
preparation: ready
---

# The workspace page's tiles without cut texts

The maintainer chose direction 1, *Laatat*, of `design-system/prototypes/rounds/2026-12-27-workspace-top-bar-1` (27.12.2026, `@proto-workspace-top-bar`). The workspace page keeps today's tiles, without cut texts.

## Next action

Implement direction 1 in the workspace page's top bar as the round and its `NOTES.md` show it.

## Acceptance Criteria

- [x] The sound and model tiles show only the chosen value. "· oletus" and "· oma" are gone from the bar; the pickers still tell the default from the workspace's own.
- [x] No text in the bar is cut from 360 px to the desktop in any language of the product: long workspace names, paths without spaces, and the longest sound and model names wrap or take their own row.
- [x] When multiplayer is not configured on the server, neither its button nor the notice is shown. A pause by the administrator and a failed start are told on a row of their own that takes its space, not over the description.
- [x] The actions, their conditions and the number of presses are as today.
