---
created: 2026-12-10
updated: 2026-12-10
type: improvement
reporter: jari
status: done
priority: normal
provenance: chat
source_ref: chat:pi-conductor/2026-12-10/model-picker-close
lane: unlaned
preparation: ready
closed: 2026-12-10
---

# Model picker: closing the picker applies the chosen model without pressing Valitse

## Description

Observation from the maintainer while testing (chat, 10.12.2026):

In the model picker, choosing a model in the list does not take effect on its
own: the person still has to press **Valitse** (Choose). If they pick a model
and close the picker, the choice is lost. Expected: picking a model (and a
thinking level) and then closing the picker applies that choice; closing is
the commit.

Where: `web/src/components/ModelListPicker.tsx` (the `model-commit` button,
`words.choose`) and its host `web/src/app/PiModelList.tsx`, used by the
conversation's model chip (`BrowserConversation.tsx`) and the workspace
default model tile (`WorkspaceModelTile.tsx`).

The maintainer asked for this exact behaviour, so it is implemented directly
without a prototype round.
