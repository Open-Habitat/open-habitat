---
created: 2026-11-29
updated: 2026-11-29
type: bug
reporter: jari
status: testing
priority: normal
provenance: chat
source_ref: chat:conductor-2711/agent-message-key
lane: agent-offers
lane_seq: 3
preparation: ready
---

# Agent guide's message example omits the required idempotency key; uncertain follow-up cannot be resolved

## Description

Anonymized report from a production deployment (28.11.2026).

The agent guide (`internal/daemon/host-context.md`, "Messages to the person's
other conversations") shows
`open-habitat agent message create --conversation pi:UUID --text-file -`
without `--idempotency-key`. The CLI refuses that with `invalid_arguments:
--idempotency-key requires an explicit UUID` (verified in
`internal/cli/agent_conversations_linux.go`).

With a fresh key, while the target conversation was busy and
`--delivery follow-up` was set, the command returned `control_uncertain`
("daemon refused personal operation; inspect input and native state; do not
replay uncertain work"), and the message did not appear in the target's
history within 90 s. The agent then has no supported way to learn whether the
message was queued, and the error forbids retrying.

Expected: the guide's example includes the key (created first and kept, as
for offers), and an uncertain follow-up delivery can be resolved, either by
reading the message state by key or by a replay with the same key that returns
the original outcome.
