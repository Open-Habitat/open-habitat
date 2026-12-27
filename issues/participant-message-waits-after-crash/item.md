---
created: 2026-12-24
updated: 2026-12-27
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: trial of the installed product
source_ref: taskfleet:01mam2vmyztefnprd3y6zta4sr/trial-finding:participant-message-waits-after-crash
originating_run: 01mam8gm9a5jsmfm9t8yvt5w7q
originating_run_kind: spinoff
lane: participant-undelivered
preparation: ready
---

# After a crash a participant's undelivered message looks as if it still waits

## Description

## Description

In a shared conversation, a participant's message that waited for the agent
when Habitat crashed is shown as still waiting for the agent to become free.
The agent is resting and nothing will deliver the message until somebody
writes again. The owner's own messages stand as not delivered in the same
situation, with a press to send, edit or remove them.

## Steps

1. Share a conversation with a participant and let the owner's agent work on a
   long command.
2. The participant writes a message; it waits for the turn.
3. Kill the owner's daemon hard (`systemctl kill -s KILL --kill-whom=main` on
   its unit) and let it come back.
4. Open the conversation as the participant and as the owner.

## Expected

The message stands as not delivered. Its writer can send, edit or remove it.
The owner sees the same state and has the same rights over it as today.
Nothing is sent twice.

## Observed

Both see that the message waits until the agent is free, while the agent
rests. The writer can only cancel it. It stayed so for as long as it was
watched (2.5 minutes), in two of two tries. When the participant wrote again,
the waiting messages went out together, in order and once, so nothing is lost;
the page just says something untrue.

## Why this is not fixed yet

It needs a contract change, which waits for the maintainer.

- `held` in `contracts/v1/conversation-guest.schema.json` has the states
  `held` and `delivering` only. The participant's and the owner's view read
  the same rows.
- The browser cannot infer it. `run.state` is `stopped` also for the moments
  after a planned restart, when the message does go on by itself, and `idle`
  once the owner has started the agent. That schema also says that the browser
  infers none of these facts.
- `restoreConversationUnsent` (`internal/daemon/unsent_linux.go`) puts the
  message back into the shared queue after a crash, and the next start for any
  reason delivers it. That is not how the owner's undelivered messages behave:
  only a press sends those. `endUnsent` does the same when the agent's process
  ends while the daemon lives; this was read from the code, not tried.

## Proposed Solution

1. Add the state `undelivered` to `held`: nothing sends this message by
   itself; its writer can send or cancel it.
2. The daemon keeps such a message out of the delivery queue, so a start or
   another person's message does not send it. It still counts against the
   queue and image limits, and still goes when its writer is removed.
3. Edit and remove use the existing `cancel`, which returns the text to its
   writer only.
4. Send gets a participant operation of its own, `resend`, with the message
   ID, and the gateway admits that route. The daemon checks the writer and the
   membership as `cancel` does, moves the message back to the queue under its
   own ID, and answers `not_held` to a second press. The companion already
   recognises a delivered message by its ID.
5. The owner sees the state without buttons, as today.

The alternative to 4 is `cancel` followed by `send` in the browser. It needs
no route, but a page closed between the two loses the message.

To decide with it: a message that waited over a crash starts no tools today,
also from a person with full rights, because it may be days old. When its
writer presses Send, the press is a new act, so the recommendation is to use
the rights the writer has at that moment. Keeping the restriction is the
cautious alternative.

## Acceptance Criteria

- [ ] After a crash both views show the message as not delivered.
- [ ] Its writer can send, edit and remove it; nobody else can.
- [ ] Neither a start of the agent nor another person's message sends it.
- [ ] Two presses, also in two windows, send it once.
- [ ] After a planned restart it still goes on by itself, once.

## Decisions

### 2026-12-26T05:27:05Z · @jari

26.12.2026: after a crash the participant's message stands as not delivered, and its writer decides whether to send, edit or remove it. Nothing sends it by itself. This approves the contract change in Proposed Solution.

### 2026-12-26T05:27:05Z · @conductor

Not asked from the maintainer, for later review: pressing Send is a new act, so the message gets the rights its writer has at that moment, as the proposal recommends. Alternative: keep it without tools.
