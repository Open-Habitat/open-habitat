---
created: 2027-01-01
updated: 2027-01-01
type: bug
status: testing
priority: high
provenance: other
provenance_detail: Reproduced with synthetic message bodies while preparing the Teams approval prototype
source_ref: taskfleet:01mb7rtyxz8qw9v3tfp9eybed9/teams-approval-full-message
originating_run: 01mb7rtyxz8qw9v3tfp9eybed9
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# Teams approval hides the end of long messages and removes paragraph breaks

## Description

A person can approve a Teams message in their name without seeing its last paragraph in the approval text. A correction or a commitment there can reverse the meaning. The technical call is collapsed and requires reading raw arguments. This matters with or without the proposed agent line.

## Reproduction

Call `describe` in `internal/daemon/microsoft-permission.mjs` with a read stub returning null, `body.body.contentType` set to `text` and `body.body.content` set to `"First.\n\nSecond. " + "x".repeat(250) + " Cancel the event."`. Reproduced for `send-chat-message`, `send-channel-message` and `reply-to-channel-message`: the quoted text in `consequence` starts with `First. Second.`, ends with an ellipsis at character 240 and omits the cancellation. `teamsText` uses the shortened `plain` summary. The proposed message itself is not shortened.

## Acceptance Criteria

- [ ] Before approving a chat, channel post or reply, the person can read the entire outgoing message with its paragraph boundaries, without inspecting technical arguments.
- [ ] The end and the decision controls are reachable on a phone. Tests cover a final sentence beyond 240 characters and a multi-paragraph message.
