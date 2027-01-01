---
created: 2026-12-24
updated: 2027-01-02
type: improvement
status: testing
priority: normal
provenance: other
provenance_detail: found while fixing agent-message-quote-not-found
source_ref: taskfleet:01mamwv9h60t23gg9zc2hbtwnb/intake:history-multiple-sent-messages
originating_run: 01mamwv9h60t23gg9zc2hbtwnb
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# History shows only the first of several agent messages sent in one command

## Report

`contracts/v1/history.schema.json` holds one `sent_agent_message` fact per
bash tool entry. When one command sends several agent messages (for example,
two `open-habitat agent message create` invocations in one bash call), the
quote lookup reads every complete typed result in the command's output, so
each message can be quoted, but the history entry projects only the first
result. The browser therefore draws only the first sent message row; the
others have no card.

## Expected

Every message the command sent is represented in history and drawn in the
browser, without changing what a single-message result means.

## Current limit

The history contract has a single optional `sent_agent_message` on an entry.
The quote fix kept that contract unchanged and made every message in the
command's output quotable; this issue tracks showing the rest.
