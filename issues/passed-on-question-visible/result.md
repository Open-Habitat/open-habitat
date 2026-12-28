# Result

A worker's Taskfleet question that its parent passed on with `taskfleet run
escalate` now appears in the parent conversation's existing Open questions
notice and panel, with the worker's question and offered options and a
"Worker asks" source label. It is read from Taskfleet's own `open_ask` on each
spinoffs poll, not copied into a native Pi question record; an answered,
expired or withdrawn ask is absent on the next read. The person answers by
quoting the question in the conversation, which sends the quoted reply to the
parent agent; the agent records the answer with `taskfleet run answer
--decided-by person`. The agent guide says so and no longer asks the agent to
duplicate the escalated question in `open_questions`.

The daemon sends `open_ask` on a spinoffs row only for a live escalated ask,
bounded and validated; the field is stripped for pages that do not send the
wire-additions opt-in, so older closed schemas keep working. Contract
generation and the UI reference were regenerated.

## Checks

- Go daemon tests: `openAskRow` accepts only live escalated asks and rejects
  open, expired, answered, malformed and oversized ones; `serveSpinoffs` sends
  the ask only with the opt-in header; a synthetic `tf_<run>_<ask>` reply target
  builds the question excerpt only while Taskfleet still reports that ask
  escalated; legacy wire strips `open_ask`.
- `./scripts/test-focused.sh --area contracts`: contracts valid, generation
  clean (151 schemas, 245 fixtures, 56 scenarios).
- `./scripts/test-web-fast.sh`: 355 files, 3148 tests passed; biome and
  typecheck clean; UI reference current.
- Browser `open-questions.spec.ts`: an escalated worker ask appears in the
  notice and panel, quoting it fills the composer quote, sending shows the
  pending answer, and removing the ask from Taskfleet removes the question.
  All 19 tests passed.

## Limits

- Browser evidence uses the synthetic Taskfleet fixture; the real Taskfleet
  binary's `run escalate` was not driven in a browser.
- The person's reply reaches the parent agent as a quoted answer; Taskfleet's
  `run answer` remains the agent's write. The question stays visible until the
  agent answers it or Taskfleet expires/withdraws it.

## Changelog

- A worker question passed on to the person now appears in the conversation's
  open questions and can be answered there.

## Decisions for later review

- **Relay through the main agent, not a new direct Taskfleet write path.**
  This keeps the earlier product rule that the person talks to the main agent,
  while the displayed question and its disappearance come straight from
  Taskfleet's state.
- **Synthetic `tf_<run>_<ask>` quote key.** The existing reply-to transport
  accepts it without a new contract field; the daemon re-reads Taskfleet on
  send and refuses a question no longer waiting for the person.
