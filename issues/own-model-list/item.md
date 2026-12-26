---
created: 2026-12-26
updated: 2026-12-26
type: feature
reporter: jari
status: in-progress
priority: normal
related: ['@quick-model-choice']
preparation: ready
lane: model-list
lane_seq: 10
---

# The server keeps a person's own list of models with their levels

A person keeps a list of the models they use, in their order and each with its thinking level. The maintainer has chosen how it looks and works (@quick-model-choice, `design-system/prototypes/rounds/2026-12-26-mallin-pikavalinta-4/NOTES.md`, version 1, *Karsittu*). This is what the daemon does for it; the browser half is @quick-model-choice.

## Next action

Implement, as its own landable part (points 1 to 3, 6, 7 and the daemon's side of 10 in the notes):

- Read and write the list, its order and the default levels through Pi's own settings (`enabledModels`, `modelThinkingLevels`). The starting list is written only at the first change. An empty list is never written, because to Pi it means every model.
- The rule for the basic models a new list starts with, without Haiku, in one place.
- Every conversation starts with a named model, so that reordering the list never changes the model of anything.
- A newer version of a listed model is recognised with the grouping of older models the daemon already has. Taking it keeps the level and the place. An answer to keep the old one is remembered in the account preferences.
- Which schedules and workspaces use a model, for the notice when it is removed or changed.
- A schedule has a thinking level of its own.

## Acceptance Criteria

- [ ] The list, its order and levels made in Habitat are the ones Pi itself reads, and the other way round.
- [ ] Reordering the list changes no running or new conversation's named model.
- [ ] Without a change by the person nothing is written.
- [ ] A kept old version is not offered again on another device.
- [ ] A schedule keeps its own level over a change of the model's default.
- [ ] An independent review, because this changes contracts.
