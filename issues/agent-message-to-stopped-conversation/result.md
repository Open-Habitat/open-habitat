# Agent message to a stopped conversation: start result in the reply, named refusals

## What the report was

The plain case already worked: a `follow-up` or `send` to a conversation
whose Pi is stopped (with the handle of the person's stop, or with no handle
after a daemon restart) is held, Pi starts and the message is delivered. A
new daemon test shows this on the code as it was. The reported
`control_uncertain` could not be reproduced on this route: since the previous
fix every admission refusal on it is answered `message_not_admitted`.

What did reproduce is the rest of the report, a message that never arrives
and later attempts refused without a reason:

- The receiver's start was only begun when the reply was written. When that
  start failed (Pi did not come up, its workspace had moved, the live limit
  was reached), the sender had been told `state: held` and nothing else, and
  the message waited undelivered until someone started the conversation.
- While that message waited, every further agent message to the conversation
  was refused `message_not_admitted`, with a text about turns and steers
  that named none of this. Nothing retried the start, so the same key and a
  new key were refused alike, for as long as nobody opened the conversation.
- A `follow-up` to a conversation Habitat may not start (terminal history, or
  a workspace that is gone) answered `resource_not_found`, and an archived
  one `message_not_admitted`.

## Changes

- **The start's result is in the first reply.** The agent route waits for
  the start it asked for (within the same 16 s bound as before). A start
  that fails is answered `state: held`, `outcome: held` and `start_problem`,
  as the same key already answered later.
- **Another message tries the start again.** An agent message to a
  conversation whose held messages wait for a failed or stopped start starts
  Pi again, once per request. A `follow-up` waits for that start and queues
  behind the waiting messages' turn; a `send` is refused, as before, because
  an agent's message is never joined with held ones.
- **Refusals are named.** `undelivered_messages` (earlier messages still
  wait), `conversation_archived`, and `read_only_history` (no Pi that Habitat
  may start; now for a follow-up as for a send). Each wrote nothing and left
  the key unspent, and the CLI says so and what has to change.
  `message_not_admitted` remains for the rest.
- **An agent's message has its own length budget**, since it is never joined
  with the held ones; behind a long held message it was refused as too long.
- The browser's own send route is unchanged.
- Guide ("Messages to the person's other conversations"), agent skill,
  `--idempotency-key` help and the schema description say the same.

## Verification

- `TestAgentMessageToAStoppedConversationStartsItsPi`: stopped with a handle
  and without one, `follow-up` and `send`; delivered once; the same key
  answers `outcome: accepted`.
- `TestAgentMessageToAnIdleAndABusyConversation`: an idle target starts a
  turn; a busy one queues a follow-up (same key: `pending`, then `accepted`,
  not written twice) and refuses a send, whose unspent key delivers after the
  turn.
- `TestAgentMessageWhenTheStoppedConversationCannotStart`: the failed start
  in the first reply; same-key replay answers the same; another message is
  refused `undelivered_messages` after exactly one more start; once Pi can
  start, the refused key delivers behind the held message.
- `TestAgentMessageRefusalsNameWhatTheSenderCanActOn`,
  `TestAgentMessageBehindALongHeldMessageIsNotTooLong`, and the CLI's
  `TestAgentMessageRefusalAndReplayGuidance`.
- `scripts/test-focused.sh --area go` for `./internal/daemon` and
  `./internal/cli`, `--area contracts`, and the browser spec
  `agent-messages.spec.ts` and `queued-send.spec.ts`.
- `/llm-review` (finder gpt-6-astra, verifier claude-fable-5-2) and
  `/assess-findings`: three findings, all fixed here (the length budget, a
  second ask after a start that settled at once, the refusal's wording
  during compaction). The verifier found no path to two Pi children, a
  double or lost delivery, a key spent by a refusal, an unbounded wait or a
  change to the browser route.

## Live check

In a conversation, ask the agent to send a follow-up to another conversation
that is stopped. The result shows `state: held`, the other conversation
starts and shows the message. To see a failed start, stop a conversation
whose workspace directory has been renamed and send to it: the result has
`outcome: held` and a `start_problem`, and a second message is refused with
`undelivered_messages` and a text that says what to do.

## Decisions for later review

- **A refused key stays unspent; its repeat is a new attempt.** The
  alternative was to record the refusal and answer the same key with it. An
  unspent key lets the same command deliver once the obstacle is gone, which
  is what the CLI already promises; the refusal now carries its reason, so a
  repeat that is refused again says the same thing.
- **A failed start is reported, and the message stays held.** The
  alternative was to take the message back and refuse it. Keeping it follows
  the earlier decision that a held message is never dropped; the sender
  learns the state from `outcome: held` and `start_problem`.
- **An agent's message starts a conversation that holds the person's own
  undelivered message**, which delivers that message too. `conversation
  resume` and the person's next send already do the same.
- **The reply waits for Pi's start**, so `message create` to a stopped
  conversation takes as long as the start (a few seconds, 16 s at most).

## Limits

- The reported `control_uncertain` was not reproduced; if it appears again,
  the daemon's `conversation_message_refused` log line of that request names
  the state it met.
- A person's stop that lands within the instant a start is retried can undo
  that start (the stop's own state write is unconditional). The message
  stays held and the next attempt starts Pi. The same was true of a send
  before this change.
