# Result: browser handoff fixture follows the shipped guide

## What changed

- `test/browser-host/conversation_handoff.go` recognises the handoff guide part
  in the generated `host-context.mjs` by its own heading, `## Conversation
  handoff`, instead of the old literal command example. The heading is the
  part's structural marker; a guide rewrite no longer silently turns handoff
  off in the synthetic Pi.
- `internal/daemon/conversation_handoff_linux_test.go` checks the same heading
  instead of the `--help` sentence, so conditional launch coverage does not
  depend on guide prose.
- `web/tests/conversation-handoff.spec.ts` stops the active worker's Taskfleet
  wait from the worker row (`background-spinoffs` → `stop-wait`), because a
  wait with run ids belongs to its spinoff and is not listed under the process
  pill. Commit `d22df105a` corrected the synthetic bridge to report wait run
  ids, which exposed this stale assumption in the handoff spec.

## Proof

- With the old literal fixture check restored, `conversation-handoff.spec.ts`
  `@handoff names the chosen model and never substitutes after it becomes
  unavailable` failed: `getByTestId('handoff-start')` not found (rc 1).
- With the heading check, `scripts/test-focused.sh --area browser --spec
  conversation-handoff.spec.ts` ran all 24 cases and passed (1.1m).
- `scripts/test-focused.sh --area go --go-package ./internal/daemon` with
  `-run=^TestHandoffLaunchGuidance$` passed.

## Limits and decisions for later review

- The fixture still proves only that the real launch extension delivered the
  handoff guide part, not that a model acts on it. Choice: match the part's
  heading. Alternative: add a structured launch marker. Why: the heading is the
  part's own stable identity and needs no product change; a marker would be a
  second channel to maintain.
