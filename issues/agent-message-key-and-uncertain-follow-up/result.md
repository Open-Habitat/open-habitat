# Message key in the guide, definite follow-ups, resolvable keys: implemented

## Why the follow-up came back "uncertain"

Reproduced with daemon tests and a fake Pi that stays busy. A follow-up to a
conversation whose turn is running is queued and answered `pending`. The
409 `control_uncertain` comes from admission refusing *before* it writes
anything or spends the key, so the message was not queued (which fits it never
showing up in the receiver's history). Admission refuses an agent's follow-up
when:

- another message (the person's or an agent's) is still being written to the
  same Pi (`state: pending`, normally for milliseconds), or Pi is starting;
- the turn ended while the agent wrote, or Pi is resting: a follow-up was
  refused instead of starting the next turn, though the browser's own
  follow-up already starts one;
- other definite reasons (archived, stopping, steer with no turn, ...).

The CLI then mapped every 4xx on the conversation routes to "inspect native
state; do not replay uncertain work", so a definite refusal read as an
uncertain write that the agent was not allowed to retry.

## Changes

- **Follow-up starts a turn when none runs.** On the agent route a follow-up
  to a live idle Pi, or to a resting one (held, Pi starts), goes as a send.
  The typed result keeps `delivery: follow-up`.
- **A moment early is not a refusal.** When a steer or follow-up is refused
  while a write to that Pi is still pending or Pi is starting, the agent route
  waits (at most 16 s) and asks admission again. It can do this because the
  refusal wrote nothing and left the key unspent. A send does not wait: once
  the write lands, the turn is running and a send would be refused anyway.
- **Definite refusals are named.** The agent route returns
  `message_not_admitted` for admission refusals. The CLI says that nothing was
  sent, that the key is unspent, and that the same command may be run again.
- **The key answers.** The same key with the same delivery, text and quote
  returns the typed result with a new `outcome` field (`pending`, `held`,
  `accepted`, `rejected`, `uncertain`, `cancelled`, `undelivered`), and nothing
  is sent again. Other content under the key gets `idempotency_conflict`. This
  works the same way as the offer and notice routes. The record lives with the
  conversation handle (`conversation.agentSent`, copied wherever `commands` is
  copied). Pi records a steer's or follow-up's answer for the key. A send's
  outcome comes from its receipt.
- **The guarantee holds after the handle is gone.** When a stopped
  conversation's handle is evicted, or the daemon restarts, the daemon reads
  the receiver's native history for the key before admitting. If the message
  is found there, the daemon answers with outcome `accepted` (or a conflict)
  and does not send it again. The comparison allows the
  `Attachment path:` lines that attachment expansion appends.
- **Contract.** `agent-message-sent.schema.json` gained the optional `outcome`
  property, and its description of a repeat was rewritten. Generated code was
  refreshed.
- **Guide, skill and help.** `host-context.md` ("Messages to the person's other
  conversations"), the agent skill and `message create`'s `--idempotency-key`
  help now make and print the key first, show
  `--delivery follow-up --idempotency-key "$KEY"`, and describe the safe repeat
  in one sentence. The CLI's write warning for messages now says that the same
  key and text answer a lost reply. The guide grew by about 350 bytes.

## Verification

- `TestAgentFollowUpToBusyConversationIsQueuedAndItsKeyAnswers`: a busy target
  gets back-to-back follow-ups, and the second, sent while the first is still
  on its way, is queued (with the wait set to 0 it fails with
  `message_not_admitted`). A same-key replay returns `outcome: accepted`,
  validates against the schema, and Pi receives nothing new. Other text,
  another delivery, or a browser-spent key under the same key gets
  `idempotency_conflict`. A steer after the turn ended is refused
  `message_not_admitted`, and the same key then sent as a follow-up starts the
  turn.
- `TestAgentMessageRefusalAfterTheWaitIsDefinite`: once the wait is exhausted
  the refusal is definite and the key stays unspent.
- `TestAgentMessageKeyIsAnsweredFromTheReceiversHistory` and
  `TestHistoryCarriesTheAgentsTextAndAttachmentPaths`.
- `TestAgentConversationControls`: an idle agent follow-up is now a new turn.
- CLI: `TestAgentMessageGuideExamplesParse` parses the message examples in
  `host-context.md` and the agent skill with the CLI's own request builder
  (printed key filled in, stdin text), and checks that the key line comes
  right before each one. `TestAgentMessageRefusalAndReplayGuidance`, plus new
  cases in the help and skill tests.
- `scripts/test-focused.sh --area go --go-package ./internal/daemon` and
  `./internal/cli` pass, `--area contracts` passes, and
  `scripts/check-generated.sh` is clean.
- `/llm-review` (finder gpt-6-astra, verifier claude-fable-5-2) found two
  defects, both fixed above: replay after the handle was lost, and
  attachment-expanded history text. The verifier found no path to a double
  write, a refusal that spends the key, or a change to the browser route.

## Limits

A follow-up that Pi had only queued when it stopped is not in its history, and
the daemon held no record of it once the handle went. A repeat therefore sends
it again. That is correct, because it never ran.
