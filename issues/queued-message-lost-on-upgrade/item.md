---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: in-progress
priority: high
provenance: other
provenance_detail: trial of the installed product
source_ref: taskfleet:01maks9gxyj197khpk4h1pp47y/trial-finding:queued-message-lost
originating_run: 01maks9gxyj197khpk4h1pp47y
originating_run_kind: spinoff
preparation: ready
---

# A queued message disappears when an upgrade restarts Habitat

## Description

## Description

A message a person had queued to follow the running turn (Alt+Enter while the
agent works) disappears when an upgrade restarts Habitat. The turn itself
continues by itself after the upgrade, but the queued text is in no history,
in no field and in no file, and nothing on the page says that it is gone. The
upgrade banner says at the same moment that drafts are kept and that messages
can still be sent.

## Steps

1. Start a conversation and ask the agent to run a long command.
2. While it works, queue a message to follow the turn.
3. Restart the person's daemon as an upgrade does.
4. Open the conversation again when the turn has continued.

## Expected

What a person has sent is never lost silently. After a planned stop the turn
continues once and the queued messages follow in their order, each delivered
exactly once, as if there had been no upgrade. Where exact delivery cannot be
proven, and after a crash, the text stands in the conversation as not
delivered, with a press to send it; it is never sent twice and never dropped.

## Observed

The continued turn ran, and the queued message was gone. Pi's queue and the
daemon's own held messages, receipts and pending answers live only in memory.

## Acceptance Criteria

- [ ] Every kind of the person's words that only memory held is covered:
      follow-ups, steers, messages held while Pi starts, an answer to an open
      question, a clarification, a message from another conversation and a
      scheduled wake being delivered.
- [ ] After a planned stop they are delivered in order, each exactly once.
- [ ] After a crash, or where delivery cannot be proven, they stand in the
      conversation as not delivered, with a press to send.
- [ ] The upgrade banner and the operator guide say what happens.
- [ ] Proven with the pinned Pi and a synthetic provider over two restarts in
      a row, and in the browser at desktop and phone width.
