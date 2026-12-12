---
created: 2026-12-12
updated: 2026-12-12
type: bug
status: fixed
priority: normal
provenance: ai-review
source_ref: taskfleet:01m9n11mmq8ndjtmxcff66h9e6/review-finding:sha1:e8d6f91d91788a3467577f314217c45aac5335ea
review_source: ai-review
originating_run: 01m9n11mmq8ndjtmxcff66h9e6
originating_run_kind: spinoff
labels:
- ai-review-model:claude-fable-5-2
- ai-review-model:gpt-6-astra
related: ['@pi-slash-command-dialog-timeout']
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_confidence: high
review_severity: medium-high
review_target: Pi editor question daemon diff
lane: unlaned
preparation: ready
closed: 2026-12-12
---

# Stop can stall when Pi awaits a dialog

## Description

Stop can leave a conversation stuck if Pi is awaiting a native dialog. An extension can await `ctx.ui.editor()` from an `agent_start` or `agent_end` handler; the pinned Pi editor has no abort-signal argument. If the owner presses Stop at that point, Habitat asks Pi to abort and declines both Answer and Cancel while abort is pending. Pi does not acknowledge the abort until the session is idle, which cannot happen while the handler awaits its editor reply. If the handler does not give up on the dialog itself, Habitat times out the abort and marks the RPC transport unusable; the dialog can no longer be answered or cancelled over that connection.

This path was confirmed by inspecting pinned Pi's RPC `editor` and `abort` handlers and `AgentSession.abort`, along with the abort and question handlers in `internal/daemon/conversation_linux.go`, the participant abort in `internal/daemon/guest_routes_linux.go`, and `piRPC.requestQueue` in `internal/daemon/pi_rpc_linux.go`. It was not exercised end to end. It also existed when the editor appeared as an unknown question with only Cancel. Other native dialogs awaited without an abort signal can have the same problem.

Stop should complete or report an available recovery when Pi is blocked on a dialog. Test both Stop entry points with an extension that awaits a dialog, and preserve the distinction between stopping a run and a participant answering the owner's question. Simply cancelling the dialog before asking Pi to stop could let the extension continue in that gap, so cover that ordering explicitly.

## Decisions

### 2026-12-12T20:20:17Z · @jari

(via conductor) 12.12.2026: accepted and laned.

## Resolution

### 2026-12-12T21:14:21Z · @issuectl

Both Stop routes abort before cancelling the accepted turn’s native dialogs. Verified on pinned Pi with subsequent RPC use; the focused browser specs passed.
