---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: in-progress
priority: high
provenance: other
provenance_detail: trial of the installed product
source_ref: taskfleet:01maks9gxyj197khpk4h1pp47y/trial-finding:queued-steer-turn-standing
originating_run: 01maks9gxyj197khpk4h1pp47y
originating_run_kind: spinoff
preparation: ready
related: ['@queued-message-lost-on-upgrade']
---

# A turn cut by an upgrade stays stopped when a steering message was queued

## Description

## Description

A turn that an upgrade cuts does not continue when a steering message was
queued at that moment. The conversation then reads as if the person had
stopped the agent.

## Steps

1. Start a conversation and ask the agent to run a long command.
2. While it works, send a steering message, which waits for the command.
3. Restart the person's daemon as an upgrade does.
4. Open the conversation again and wait two minutes.

## Expected

The turn continues by itself, once, as a cut turn without a queued message
does. A stop by the daemon is not a stop by the person, whatever Pi writes to
the history on its way down.

## Observed

Reproduced on two consecutive attempts. On its way down Pi takes the steering
message off its queue and writes it to the history after Habitat's
`oh-restart-stop` mark, and then saves the reply as aborted. Both readers of
the mark (the daemon's branch scan and the companion's) take the message for a
new prompt, so the aborted reply reads as the person's own stop.

## Acceptance Criteria

- [ ] The cut is decided by who stopped the turn, not by the order of two
      entries, in both readers.
- [ ] The person's own stop just before the restart stays theirs.
- [ ] A turn an earlier release cut in this way continues too.
- [ ] Proven with the pinned Pi over two restarts in a row.
