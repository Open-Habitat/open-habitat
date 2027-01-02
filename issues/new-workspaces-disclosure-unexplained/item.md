---
created: 2027-01-02
updated: 2027-01-02
type: bug
status: testing
priority: normal
provenance: test
source_ref: taskfleet:01mbadanwb6gkr8f26gmetx9as/rail-new-more-explain
originating_run: 01mbadanwb6gkr8f26gmetx9as
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# Explain mode misses the New workspaces disclosure

## Description

With at least two new workspaces that have no conversation, the desktop rail shows a disclosure to reveal the remaining workspaces. In Explain mode the disclosure has no card: it is not matched by the card for starting a conversation in a workspace. The synthetic browser settings coverage reports this as an unexplained control. Give the disclosure a card that explains expanding and collapsing this list, and verify in the desktop rail.
