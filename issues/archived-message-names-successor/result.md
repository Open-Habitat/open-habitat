# Result: an archived receiver names its open successor

## What changed

- **Message refusal and conversation show.** When an archived conversation was
  handed over, the daemon walks the stored handoff links to the last
  conversation in the chain whose archive state is active and includes
  `successor` (`agent_id` and the rail title) in the refusal's
  `error.details` and in `conversation show` replies (the status route and the
  legacy explicit conversation route). The status/handoff reads also carry the
  same optional field for the browser. A missing, unreadable, cyclic or
  archived-only chain keeps today's answer. Nothing is sent to the successor.
- **CLI and help.** `agent message create` reports the successor's title and ID
  and the exact `agent message create --conversation pi:…` command to use with
  the same key and text, instead of advising restore. The agent skill and
  message/ conversation show help say the same. Wake and run-takeover refusals
  were left as they are.
- **Browser.** The archived footer uses the server-resolved open successor,
  says where the work continued, and links to it; an archived terminal
  successor shows the ordinary archived footer and restore action. Finnish, US
  and UK English, Japanese, Simplified and Traditional Chinese texts are
  updated and locale source hashes recorded.
- **Contracts.** Optional `conversationSuccessor` is defined in common, used by
  `agent-conversation`, `conversation-handoff` read, and the conditional
  `conversation_archived` error details in `error.schema.json`; fixtures and
  negative checks cover it, and generated Go/TS contracts and UI references are
  refreshed.

## Verification

- `scripts/test-focused.sh --area contracts` passed (161 schemas, 263 fixtures,
  62 scenarios).
- Focused Go: `TestAgentMessageToArchivedHandoffNamesOpenSuccessor` covers an
  open successor, a handoff chain, an archived successor, conversation show,
  handoff read, and no automatic delivery; handoff read/anchor tests and the
  full `./internal/cli` focus passed.
- Web: `scripts/test-web-fast.sh` passed after the rebase (368 files, 3316 tests). Targeted
  browser journey `conversation-handoff.spec.ts` tag `agent offer starts one
  fresh conversation` passed at 1440 and 390 after the footer fix; an earlier
  run of the full spec was interrupted by the outer timeout after 5 passing
  tests and no failure.
- `/llm-review` finder `gpt-6-astra` call `28fec00bab714612824d46ef67e753a8`
  found F1 (browser footer used the immediate transition instead of the open
  chain successor); fixed by server-resolving `successor` on the handoff read
  and updating browser decoding/tests. Corpus receipt:
  `2027-01-02-llm-review-archived-message-names-successor`.

## Changelog

- An agent messaging an archived conversation that was handed over is told
  where the work went on, with the conversation title, ID and command to send
  there. Conversation show reports the same successor, and the archived
  conversation in the browser links to the open continuation instead of
  advising restore.

## Decisions for later review

- The wire carries one optional `successor` object `{agent_id, title}` in error
  details, conversation show, and handoff read; the chain is resolved in the
  daemon from durable links and active archive states, so clients do not guess.
- Wake and run-takeover still refuse with `conversation_archived` alone; the
  message route and conversation show were the issue's scope.
