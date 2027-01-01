# Result: history shows every message one command sent

The history entry keeps `sent_agent_message` for the unchanged single-message
case and adds an optional `sent_agent_messages` array holding every complete
typed result in order when one bash command sent more than one. Both are
validated by `history.schema.json` and live events by `event.schema.json`, and
the contract generator was refreshed.

The daemon projects all results, redacts every sent fact for shared-conversation
participants (and omits the tool blocks for any sent result), and emits both
shapes in live history events. The browser helper reads either shape, registers
every sent message for quotes and search jumps, and draws a row for each sent
message instead of replacing the rest with the first.

## Verification

- `go test -count=1 ./internal/daemon -run 'TestHistoryProjectsAgentMessagesBothWays|TestSentResult|TestSentResults|TestHistoryShowsEverySentMessageAmongMixedOutput|TestAgentMessageQuote|TestGuest'` passed.
- `./scripts/check-generated.sh` and `scripts/validate-contracts.py` passed, including negative checks for `sent_agent_messages`.
- `vitest run src/app/HistoryView.test.tsx src/components/AgentMessage.test.tsx src/app/history.test.tsx` passed (62 tests), with a new HistoryView test drawing both rows from one result.
- Biome and `tsc --noEmit` passed on the changed web files.

## Limits

No Playwright browser spec or live daemon was run; the browser proof is the
component/timeline test over a validated `sent_agent_messages` entry. A command
with only one result still produces exactly `sent_agent_message` as before.
