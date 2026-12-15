---
created: 2026-12-15
updated: 2026-12-15
type: improvement
reporter: jari
status: testing
priority: normal
provenance: chat
preparation: ready
lane: panel-per-conversation
lane_seq: 1
collision: [web/src/app/ViewHost.tsx]
---

# Side panel state belongs to the conversation

# Side panel state belongs to the conversation

## Description

Jari (15.12.2026): he had an HTML view offered by an agent open in the side panel, switched to another conversation, and the same view stayed open beside the other conversation. The open panel should be conversation state: switching conversations shows that conversation's own panel state (or none), and returning to the first conversation restores its panel as it was.

Expected:
- The open panel (offered view, file, server browser, editor or whatever the side panel hosts), and where cheap its scroll/size, is remembered per conversation. A conversation that never opened anything shows no panel.
- Returning restores the panel without reloading more than needed; a view that no longer exists closes quietly.
- Survives a page reload for the same browser (local storage keyed by conversation is enough; no server state needed).
- Phone follows the same rule: the panel covering the conversation does not follow to another conversation.
- Exception: a Jatkumo successor opened from a conversation inherits the source's open panel (the selected Jatkumo design keeps the panel open across the handoff).
- Workspace-level panels that are not tied to a conversation (if any, such as the workspace editor opened from the workspace home) keep their current behaviour; decide and state which panels are per-conversation in the result.

## Comments

### 2026-12-15T15:46:18Z · @agent

Result: Offered views and files (including the selected file in a folder offer), the guide, the editor pane and the server-browser pane remember their selection and split width per conversation in the same tab, including after reload. Missing offers close quietly. Jatkumo keeps the live pane when starting a successor. Outside conversations, the browser pane retains its own state; the running browser stays account-wide and editor documents stay workspace-bound. Workspace home does not mount the editor, and the terminal is not part of this slot.
