---
created: 2026-12-12
updated: 2026-12-12
type: bug
status: fixed
priority: normal
provenance: test
source_ref: taskfleet:01m9n11mmq8ndjtmxcff66h9e6/native-slash-command-dialog
originating_run: 01m9n11mmq8ndjtmxcff66h9e6
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-12
---

# Pi slash commands that await a dialog cannot receive its answer

## Description

A Pi extension command can ask a question in the conversation but cannot get the person's response if it awaits that dialog before returning. This was observed against pinned Pi 1.10.0: a synthetic registered slash command awaited `ctx.ui.editor("Edit plan", "First line\nSecond line")`. Habitat showed the request and admitted an answer by ID, but the native command never returned its edited text; the prompt ended with an acceptance timeout. The same editor answered successfully from a hook inside an already-acknowledged turn.

Pi sends `prompt` preflight `handled` only after a slash-command handler returns. `piRPC.requestQueue` takes `p.mu` before sending `prompt` and keeps it until the receipt (or timeout); `respondUI` also needs that lock. A handler awaiting the dialog cannot produce the receipt, and the reply cannot get past the waiting prompt. Once the prompt times out the transport is poisoned. This path is shared by the other native question kinds, not created by adding the editor view.

A fix should let a reply to the currently pending dialog reach Pi while the command awaits it, without allowing concurrent correlated commands or treating a dialog event as a receipt. Test waiting for a real answer after Pi asks, including a wait longer than the ordinary prompt receipt deadline, and verify late or duplicate replies are still not applied.

## Acceptance Criteria

- [x] A registered slash command on pinned Pi receives editor text after the normal deadline, receives select and confirm values, and can be cancelled.
- [x] Only the matching native receipt accepts the prompt; late or duplicate dialog replies are not applied.
- [x] Focused RPC race checks and affected browser specs pass.

## Resolution

### 2026-12-12T15:01:16Z · @issuectl

Pi receives the dialog response before the correlated prompt receipt. Verified against pinned Pi 1.10.0, including an editor answer beyond the ordinary deadline, select, confirm and cancellation.
