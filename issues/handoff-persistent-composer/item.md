---
created: 2027-01-02
updated: 2027-01-02
type: improvement
status: untriaged
priority: normal
provenance: agent
source_ref: taskfleet:01mbb558v78hwxywyzks1e1rvr/persistent-composer
originating_run: 01mbb558v78hwxywyzks1e1rvr
originating_run_kind: spinoff
related: ['@handoff-transition']
---

# Keep one composer across a conversation handoff

## Description

Continuing into a new conversation should let the person keep typing in the same field while the predecessor page and the opening sheet are visible together. Today the field is inside the agent-keyed `BrowserConversation` tree. It remounts on the switch, so carrying the draft and restoring focus and selection are not the same as retaining the actual field, especially during composition or dictation. Mounting both conversation trees would create two editors with different send targets.

Extract one persistent editor for the local continuation, leaving each conversation's transcript and command/status controller keyed to its own agent. Make the field's draft scope, upload and file context, quote/answer provenance and command destination explicit. The source must not receive a normal message sent as part of opening the successor. A plain message explicitly sent while waiting needs one browser-owned attempt, bound to that start and handed to the successor only after confirmed admission is possible; a definite refusal returns the text and an uncertain result cannot be replayed as a new send. Preserve the existing authority for question responses and other non-queueable actions. Do not retain native history or use a server change for the view transition.

Prove one textarea node, focus and selection through the local switch (including reduced motion and phone), ordinary navigation still isolating drafts and commands, and one delivery under refresh, another tab, refusal and uncertain reply. Separate the editor extraction from the card/sheet and rail motion so the extraction can be tested without timing effects. See `issues/handoff-transition/result.md` for the split and a smaller read-only sheet option.
