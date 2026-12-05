---
created: 2026-12-05
updated: 2026-12-05
type: improvement
status: untriaged
priority: normal
provenance: other
provenance_detail: Maintainer manual acceptance test
source_ref: maintainer:local-sign-in/agent-note-prompt-preview
preparation: ready
---

# Remove the raw agent instruction from the default preferences flow

## Description

The preferences conversation currently shows the long generated agent instruction before starting (NoteConversationStep). The maintainer does not want that prompt displayed at this step. Proposed: show a short explanation of what will happen and a clear start action, not the raw prompt or its text duplicated into the draft. Preserve intentional start and approval before any preferences file is written. Settle the precise instruction delivery and any optional inspection affordance during preparation; no prototype on OpenAI.
